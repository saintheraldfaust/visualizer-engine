use crate::store::{identifier, StudioResult};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "lowercase")]
enum Hair {
    Twists,
    Fade,
    Afro,
    Locs,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Program {
    title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    hair: Option<Hair>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    sound: Option<Sound>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    effects: Vec<Effect>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    presentation: Option<Presentation>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    style: Option<Style>,
    portrait: Vec<Mark>,
    landscape: Vec<Mark>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Effect {
    name: String,
    at: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pitch: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    tail: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    gain: Option<f64>,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
enum Sound {
    Pocket,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
enum Presentation {
    Environment,
    Reference,
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Style {
    background: String,
    ink: String,
    surface: String,
    accent: String,
    signal: String,
    grid_color: String,
    texture: String,
    display_font: String,
    detail_font: String,
    corner_radius: f64,
    outline: f64,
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    exit: Option<f64>,
    motion: String,
}

pub const MIN_TYPE_SIZE: f64 = 0.025;

fn unit(value: f64) -> bool {
    (0.0..=1.0).contains(&value)
}

impl Program {
    // Only repair model output. Project files and imports retain strict validation.
    #[cfg(test)]
    pub fn normalize_generated(&mut self, duration: f64) {
        for mark in self.portrait.iter_mut().chain(&mut self.landscape) {
            if mark.kind == "type" && unit(mark.size) {
                mark.size = mark.size.max(MIN_TYPE_SIZE);
                // Type uses a baseline. Its nominal height can extend above y
                // and is unused by the painter. Keep the stored box valid.
                if unit(mark.y) && unit(mark.height) && mark.y + mark.height > 1.0 {
                    mark.height = 1.0 - mark.y;
                }
            }
        }
        // A dotted route is one reveal. Keep independent moving bodies untouched.
        for marks in [&mut self.portrait, &mut self.landscape] {
            for run in marks.chunk_by_mut(|a, b| {
                a.kind == "dot"
                    && b.kind == "dot"
                    && a.role == b.role
                    && a.width <= 0.05
                    && b.width <= 0.05
                    && matches!(a.motion.as_str(), "cut" | "snap" | "slide")
                    && matches!(b.motion.as_str(), "cut" | "snap" | "slide")
                    && a.exit == b.exit
                    && a.enter <= b.enter
            }) {
                if run.len() >= 4
                    && run
                        .iter()
                        .all(|m| unit(m.enter) && unit(m.settle) && m.settle >= m.enter)
                {
                    let start = run[0].enter;
                    for dot in run {
                        dot.enter = start;
                        dot.settle = dot.settle.min(start + 0.25 / duration);
                    }
                }
            }
        }
    }

    pub fn validate(&self) -> StudioResult<()> {
        if self.effects.len() > 512 || self.effects.iter().any(|e| {
            !matches!(e.name.as_str(), "bop" | "bubble" | "swipe" | "tuck" | "key" | "latch" |
                "cursor" | "ink" | "windup" | "rewind" | "bloom" | "resolve" |
                "hover" | "click" | "spring" | "drop" | "flick" | "ribbon" | "dial" |
                "eject" | "switch" | "stamp" | "knock" | "paper" | "coin" | "jump" | "glass" | "boot")
                || !(0.0..=600.0).contains(&e.at)
                || !(-12.0..=12.0).contains(&e.pitch.unwrap_or(0.0))
                || !(0.25..=2.0).contains(&e.tail.unwrap_or(1.0))
                || !unit(e.gain.unwrap_or(1.0))
        }) {
            return Err("Check the effect name, start time, pitch, tail and gain. Use up to 512 effects.".into());
        }
        if self.title.trim().is_empty() || self.title.chars().count() > 64 {
            return Err("Give the custom composition a short title.".into());
        }
        if let Some(style) = &self.style {
            let colors = [
                &style.background,
                &style.ink,
                &style.surface,
                &style.accent,
                &style.signal,
                &style.grid_color,
            ];
            let is_color = |color: &String| {
                color
                    .strip_prefix('#')
                    .is_some_and(|hex| hex.len() == 6 && hex.bytes().all(|c| c.is_ascii_hexdigit()))
            };
            let is_font = |font: &str| matches!(font, "condensed" | "grotesk" | "pixel" | "mono");
            if !colors.into_iter().all(is_color)
                || !is_font(&style.display_font)
                || !is_font(&style.detail_font)
                || !matches!(style.texture.as_str(), "none" | "dots" | "grid")
                || !(0.0..=36.0).contains(&style.corner_radius)
                || !(0.0..=12.0).contains(&style.outline)
            {
                return Err("The generated reference style uses unsupported colors, type or shape settings.".into());
            }
        }
        if self
            .portrait
            .iter()
            .chain(&self.landscape)
            .any(|m| m.kind == "sketch")
        {
            let mut sketch_id = None;
            for (marks, source) in [(&self.portrait, true), (&self.landscape, false)] {
                let marks: Vec<_> = marks.iter().filter(|m| m.kind != "cue").collect();
                if marks.len() != 1
                    || marks[0].kind != "sketch"
                    || sketch_id.is_some_and(|id| id != marks[0].id.as_str())
                    || marks[0].enter != 0.0
                    || marks[0].exit.is_some()
                    || marks[0].text.len() > 24000
                    || (source && marks[0].text.trim().is_empty())
                    || (!source && !marks[0].text.is_empty())
                {
                    return Err("Use one player sketch plus optional cues per layout with up to 24000 bytes of source in portrait only.".into());
                }
                sketch_id = Some(marks[0].id.as_str());
            }
        }
        for (layout, marks) in [("portrait", &self.portrait), ("landscape", &self.landscape)] {
            let mut end = 0.0;
            let mut shots: Vec<_> = marks.iter().filter(|m| m.kind == "simulation").collect();
            shots.sort_by(|a, b| a.enter.total_cmp(&b.enter));
            for m in shots {
                if m.width < 0.01
                    || m.height < 0.01
                    || m.enter < end
                    || m.enter >= 1.0
                    || (layout == "portrait" && (m.text.trim().is_empty() || m.text.len() > 12000))
                    || (layout == "landscape" && !m.text.is_empty())
                    || !self
                        .landscape
                        .iter()
                        .any(|a| a.kind == "simulation" && a.id == m.id)
                    || !self
                        .portrait
                        .iter()
                        .any(|a| a.kind == "simulation" && a.id == m.id)
                {
                    return Err(
                        "Use one active simulation with matching IDs and bounded portrait source."
                            .into(),
                    );
                }
                end = m.exit.unwrap_or(1.0);
            }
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
                if !matches!(
                    mark.kind.as_str(),
                    "rectangle"
                        | "dot"
                        | "type"
                        | "line"
                        | "cue"
                        | "sprite"
                        | "sketch"
                        | "simulation"
                        | "solarSystem"
                        | "earth"
                        | "mars"
                        | "artifact"
                        | "arrow"
                        | "connector"
                        | "pointer"
                        | "wave"
                        | "astronaut"
                        | "speech"
                        | "metric"
                ) || !matches!(mark.role.as_str(), "ink" | "surface" | "accent" | "signal")
                    || !(matches!(mark.motion.as_str(), "cut" | "slide" | "snap")
                        || (mark.kind == "dot"
                            && matches!(mark.motion.as_str(), "orbit" | "fall" | "travel")
                            && mark.settle > mark.enter))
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
                    || mark
                        .exit
                        .is_some_and(|end| !unit(end) || end <= mark.enter || end < mark.settle)
                    || mark.settle < mark.enter
                    || mark.x + mark.width > 1.00001
                    || mark.y + mark.height > 1.00001
                    || (!matches!(mark.kind.as_str(), "simulation" | "sketch")
                        && mark.text.chars().count() > 110)
                {
                    return Err(format!(
                        "Check {} in {}. Require x + width and y + height <= 1 and 0 <= enter <= settle <= exit <= 1. Limit non-simulation text to 110 characters.",
                        mark.id, if orientations.is_empty() { "portrait" } else { "landscape" }
                    ));
                }
                if mark.kind == "sprite"
                    && (mark.text.split('/').count() != 8
                        || !mark.text.split('/').all(|row| {
                            row.len() == 8 && row.bytes().all(|b| matches!(b, b'0'..=b'4'))
                        }))
                {
                    return Err("Sprites require eight rows of eight palette indices.".into());
                }
                if (mark.kind == "type" && mark.size < MIN_TYPE_SIZE)
                    || (matches!(mark.kind.as_str(), "type" | "cue" | "speech" | "metric")
                        && mark.text.trim().is_empty())
                {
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

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn sprite_masks_are_bounded() {
        let sprite = json!({"kind":"sprite","id":"badge","x":0.1,"y":0.1,"width":0.5,"height":0.5,
            "role":"ink","size":0.1,"motion":"snap","text":vec!["01234321";8].join("/"),"enter":0.0,"settle":0.1});
        let mut program: Program = serde_json::from_value(
            json!({"title":"Badge","portrait":[sprite],"landscape":[sprite]}),
        )
        .unwrap();
        program.validate().unwrap();
        program.portrait[0].text = "5".repeat(64);
        assert!(program.validate().is_err());
    }

    #[test]
    fn dotted_paths_arrive_as_one_without_retiming_the_satellite() {
        let mut dots: Vec<_> = (0..8)
            .map(|i| {
                json!({
                    "kind":"dot","id":format!("point-{i}"),"x":0.05*i as f64,"y":0.3,
                    "width":0.01,"height":0.01,"role":"signal","size":0.01,"motion":"cut",
                    "text":"","enter":0.1+i as f64*0.03,"settle":0.11+i as f64*0.03
                })
            })
            .collect();
        dots.push(
            json!({"kind":"dot","id":"satellite","x":0.1,"y":0.1,"width":0.8,"height":0.8,
            "role":"signal","size":0.04,"motion":"orbit","text":"","enter":0.1,"settle":0.92}),
        );
        let mut program: Program = serde_json::from_value(json!({
            "title":"Orbit","portrait":dots,"landscape":dots
        }))
        .unwrap();
        program.normalize_generated(30.0);
        program.validate().unwrap();
        for marks in [program.portrait, program.landscape] {
            assert!(marks[..8]
                .iter()
                .all(|m| m.enter == 0.1 && m.settle <= 0.109));
            assert_eq!(marks[8].settle, 0.92);
        }
    }
}
