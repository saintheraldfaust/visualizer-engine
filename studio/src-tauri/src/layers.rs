use crate::store::{identifier, StudioResult};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Default, Debug, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct LayerEdits {
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    shared: BTreeMap<String, Edit>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    portrait: BTreeMap<String, Edit>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    landscape: BTreeMap<String, Edit>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    added: Vec<AddedLayer>,
}

#[derive(Clone, Default, Debug, Serialize, Deserialize)]
#[serde(default)]
struct Edit {
    #[serde(flatten)]
    properties: Properties,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    keys: Vec<Key>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct Key {
    at: f64,
    #[serde(flatten)]
    properties: Properties,
}

#[derive(Clone, Default, Debug, Serialize, Deserialize)]
#[serde(default)]
struct Properties {
    #[serde(skip_serializing_if = "Option::is_none")]
    x: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    y: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    scale: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    rotation: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    opacity: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    hidden: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    color: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    text: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct AddedLayer {
    id: String,
    kind: String,
    scope: String,
    start: f64,
    end: f64,
}

impl Properties {
    fn validate(&self) -> bool {
        [
            (self.x, -2.0..=2.0),
            (self.y, -2.0..=2.0),
            (self.scale, 0.01..=10.0),
            (self.rotation, -360.0..=360.0),
            (self.opacity, 0.0..=1.0),
        ]
        .into_iter()
        .all(|(value, range)| value.is_none_or(|n| range.contains(&n)))
            && self.color.as_ref().is_none_or(|color| {
                color.len() == 7
                    && color.starts_with('#')
                    && color[1..].bytes().all(|c| c.is_ascii_hexdigit())
            })
            && self.text.as_ref().is_none_or(|text| {
                text.encode_utf16().count() <= 240
                    && !text.chars().any(char::is_control)
                    && !text.contains(['\u{2028}', '\u{2029}'])
            })
    }
}

impl LayerEdits {
    pub fn is_empty(&self) -> bool {
        self.shared.is_empty()
            && self.portrait.is_empty()
            && self.landscape.is_empty()
            && self.added.is_empty()
    }

    pub fn validate(&self) -> StudioResult<()> {
        let tracks = [&self.shared, &self.portrait, &self.landscape];
        if tracks.iter().map(|edits| edits.len()).sum::<usize>() > 512 || self.added.len() > 64 {
            return Err("Use up to 512 edited layers and 64 added layers in a shot.".into());
        }
        for (id, edit) in tracks.into_iter().flat_map(BTreeMap::iter) {
            let valid = id.len() <= 240
                && id.split('/').all(identifier)
                && edit.properties.validate()
                && edit.keys.len() <= 90
                && edit
                    .keys
                    .iter()
                    .all(|key| (0.0..=1.0).contains(&key.at) && key.properties.validate())
                && edit.keys.windows(2).all(|pair| pair[0].at < pair[1].at);
            if !valid {
                return Err("A layer has invalid properties or unsorted keyframes.".into());
            }
        }
        let mut ids = BTreeSet::new();
        for layer in &self.added {
            if !identifier(&layer.id)
                || !ids.insert(&layer.id)
                || !matches!(
                    layer.kind.as_str(),
                    "text" | "rectangle" | "ellipse" | "line"
                )
                || !matches!(layer.scope.as_str(), "shared" | "portrait" | "landscape")
                || !(0.0..=1.0).contains(&layer.start)
                || !(0.0..=1.0).contains(&layer.end)
                || layer.start >= layer.end
            {
                return Err("An added layer has an invalid type or time range.".into());
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn layer_overrides_and_time_ranges_round_trip() {
        let saved = json!({
            "shared": {"ending-panel/world": {"text":"STILL LOUD","keys":[{"at":0.84,"x":0.05}]}},
            "portrait": {"earcup-schematic/ear": {"hidden":true}},
            "added": [{"id":"title","kind":"text","scope":"shared","start":0.48,"end":1.0}]
        });
        let edits: LayerEdits = serde_json::from_value(saved.clone()).unwrap();
        edits.validate().unwrap();
        assert_eq!(serde_json::to_value(edits).unwrap(), saved);
    }
}
