use crate::store::{identifier, StudioResult};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Program {
    title: String,
    portrait: Vec<Mark>,
    landscape: Vec<Mark>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Mark {
    id: String,
    kind: String,
    role: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    size: f64,
    text: String,
    enter: f64,
    settle: f64,
    motion: String,
}

fn unit(value: f64) -> bool {
    (0.0..=1.0).contains(&value)
}

impl Program {
    pub fn validate(&self) -> StudioResult<()> {
        if self.title.trim().is_empty() || self.title.chars().count() > 64 {
            return Err("Give the custom composition a short title.".into());
        }
        let mut orientations = Vec::new();
        for marks in [&self.portrait, &self.landscape] {
            if marks.is_empty() || marks.len() > 200 {
                return Err("Author 1 to 200 objects in each composition.".into());
            }
            let mut ids = BTreeSet::new();
            for mark in marks {
                if !identifier(&mark.id) || !ids.insert(mark.id.clone()) {
                    return Err(
                        "Object IDs must be unique and use lowercase text, numbers or dashes."
                            .into(),
                    );
                }
                if !matches!(mark.kind.as_str(), "rectangle" | "dot" | "type" | "line")
                    || !matches!(mark.role.as_str(), "ink" | "surface" | "accent" | "signal")
                    || !matches!(mark.motion.as_str(), "cut" | "slide" | "snap")
                {
                    return Err(
                        "The composition contains an unsupported drawing or motion recipe.".into(),
                    );
                }
                if ![
                    mark.x,
                    mark.y,
                    mark.width,
                    mark.height,
                    mark.size,
                    mark.enter,
                    mark.settle,
                ]
                .into_iter()
                .all(unit)
                    || mark.settle < mark.enter
                    || mark.x + mark.width > 1.00001
                    || mark.y + mark.height > 1.00001
                    || mark.text.chars().count() > 110
                {
                    return Err("Object positions and beat times must be normalized inside the composition.".into());
                }
                if mark.kind == "type" && (mark.text.trim().is_empty() || mark.size < 0.025) {
                    return Err("Text objects need readable size and a label.".into());
                }
            }
            orientations.push(ids);
        }
        if orientations[0] != orientations[1] {
            return Err("Both compositions must preserve the same stable object IDs.".into());
        }
        Ok(())
    }
}
