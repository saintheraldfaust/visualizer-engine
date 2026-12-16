use crate::store::{error, sha256_hex, unique_id, StudioResult};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeSet,
    fs,
    io::Write,
    path::{Path, PathBuf},
};

pub const MAX_IMAGES: usize = 8;
const MAX_IMAGE_BYTES: usize = 12 * 1024 * 1024;
const MAX_THUMB_BYTES: usize = 128 * 1024;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Reference {
    pub id: String,
    pub name: String,
    format: String,
    width: u32,
    height: u32,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub note: String,
}

#[derive(Deserialize)]
pub struct Upload {
    name: String,
    width: u32,
    height: u32,
    image: String,
    thumbnail: String,
}

fn valid_id(id: &str) -> bool {
    id.len() == 64
        && id
            .bytes()
            .all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase())
}

fn image_format(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some("png")
    } else if bytes.starts_with(&[0xff, 0xd8, 0xff]) {
        Some("jpg")
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        Some("webp")
    } else {
        None
    }
}

fn image_bytes(data: &str, limit: usize) -> StudioResult<Vec<u8>> {
    if data.len() > limit.div_ceil(3) * 4 {
        return Err("The reference image is too large.".into());
    }
    let bytes = STANDARD.decode(data).map_err(error)?;
    if bytes.len() > limit {
        return Err("The reference image is too large.".into());
    }
    Ok(bytes)
}

pub fn validate(images: &[Reference]) -> StudioResult<()> {
    let mut ids = BTreeSet::new();
    if images.len() > MAX_IMAGES {
        return Err("Attach up to eight reference images.".into());
    }
    for image in images {
        if !valid_id(&image.id)
            || !ids.insert(&image.id)
            || !matches!(image.format.as_str(), "png" | "jpg" | "webp")
            || image.name.trim().is_empty()
            || image.name.chars().count() > 120
            || image.name.chars().any(char::is_control)
            || image.note.chars().count() > 180
            || image.note.chars().any(char::is_control)
            || image.width == 0
            || image.height == 0
            || u64::from(image.width) * u64::from(image.height) > 80_000_000
        {
            return Err("A reference image has invalid metadata.".into());
        }
    }
    Ok(())
}

fn persist(path: &Path, bytes: &[u8]) -> StudioResult<()> {
    if path.is_file() {
        return Ok(());
    }
    let pending = path.with_extension(unique_id("reference"));
    let result = (|| {
        let mut file = fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&pending)
            .map_err(error)?;
        file.write_all(bytes).map_err(error)?;
        file.sync_all().map_err(error)?;
        fs::rename(&pending, path).map_err(error)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&pending);
    }
    result
}

pub fn import(root: &Path, upload: Upload) -> StudioResult<Reference> {
    let bytes = image_bytes(&upload.image, MAX_IMAGE_BYTES)?;
    let thumbnail = image_bytes(&upload.thumbnail, MAX_THUMB_BYTES)?;
    let format = image_format(&bytes).ok_or("Choose a JPEG, PNG or WebP image.")?;
    if image_format(&thumbnail) != Some("jpg") {
        return Err("The reference thumbnail is invalid.".into());
    }
    let id = sha256_hex(&bytes);
    let name: String = upload
        .name
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or_default()
        .chars()
        .filter(|c| !c.is_control())
        .take(120)
        .collect();
    let reference = Reference {
        id,
        name,
        format: format.into(),
        width: upload.width,
        height: upload.height,
        note: String::new(),
    };
    validate(std::slice::from_ref(&reference))?;
    persist(&image_path(root, &reference), &bytes)?;
    persist(
        &root.join(format!("{}.preview.jpg", reference.id)),
        &thumbnail,
    )?;
    Ok(reference)
}

fn image_path(root: &Path, image: &Reference) -> PathBuf {
    root.join(format!("{}.{}", image.id, image.format))
}

pub fn thumbnail(root: &Path, id: &str) -> StudioResult<String> {
    if !valid_id(id) {
        return Err("Invalid reference image ID.".into());
    }
    let bytes = fs::read(root.join(format!("{id}.preview.jpg")))
        .map_err(|_| "This reference image is unavailable on this Mac.")?;
    if bytes.len() > MAX_THUMB_BYTES || image_format(&bytes) != Some("jpg") {
        return Err("The reference preview is invalid.".into());
    }
    Ok(format!("data:image/jpeg;base64,{}", STANDARD.encode(bytes)))
}

pub fn stage(root: &Path, job: &Path, images: &[Reference]) -> StudioResult<Vec<String>> {
    validate(images)?;
    images
        .iter()
        .enumerate()
        .map(|(index, image)| {
            let source = image_path(root, image);
            let size = fs::metadata(&source)
                .map_err(|_| format!("Reattach {} before sending the brief.", image.name))?
                .len();
            if size > MAX_IMAGE_BYTES as u64 {
                return Err(format!(
                    "{} exceeds the reference image size limit.",
                    image.name
                ));
            }
            let relative = format!("reference-{:02}.{}", index + 1, image.format);
            let target = job.join(&relative);
            fs::hard_link(&source, &target)
                .or_else(|_| fs::copy(source, target).map(|_| ()))
                .map_err(error)?;
            Ok(relative)
        })
        .collect()
}
