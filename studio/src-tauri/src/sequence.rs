//! Compile alternating presenter and illustration beats into ordinary editable layers.
use crate::store::{Scene, StudioResult};
use serde_json::{json, Value};

pub fn requested(scene: &Scene, revision: &str) -> bool {
    let text = format!(
        "{} {} {}",
        scene.brief.narration, scene.brief.direction, revision
    )
    .to_lowercase();
    let has = |words: &[&str]| words.iter().any(|word| text.contains(word));
    let edit = if revision.trim().is_empty() {
        text.clone()
    } else {
        revision.to_lowercase()
    };
    if [
        "split screen",
        "split-screen",
        "keep them side by side",
        "keep them side-by-side",
        "keep the presenter visible",
        "no cuts",
        "without cuts",
        "no cutaways",
        "keep the character visible",
    ]
    .iter()
    .any(|word| edit.contains(word))
    {
        return false;
    }
    let host = scene
        .assets
        .iter()
        .any(|a| a.kind == "character" && a.environment == scene.environment)
        || has(&[
            "character",
            "host ",
            "presenter",
            "narrator",
            "speaker",
            "glasses",
            "beanie",
        ]);
    let graphics = has(&[
        "graphic",
        "visual",
        "chart",
        "drawing",
        "diagram",
        "illustration",
        "animation",
        "demonstration",
        "cutaway",
        "example",
    ]);
    host && graphics
        && (has(&[
            "alternate",
            "cut back",
            "cut to",
            "cut away",
            "cutaway",
            "switch between",
            "back and forth",
        ]) || (has(&["then", "next", "followed by", "after", "before"])
            && has(&["again", "return", "back to", "comes back", "reappear"])))
}

fn count(duration: f64) -> usize {
    (duration / 15.).round().clamp(1., 4.) as usize
}

pub fn instructions(duration: f64) -> String {
    let n = count(duration);
    let seconds = duration * 2. / (2 + 5 * n) as f64;
    let words = (seconds * 2.).round().clamp(2., 12.) as u32;
    format!(
        "This is a {duration} second edited sequence. Open with one big presenter line.
Author {n} cutaway(s), each followed by a fresh presenter line. The studio inserts the selected
presenter and typesets each line automatically. Each cutaway replaces the whole display and clears
on return. Describe one causal step per graphic, using the full display for an illustration with
a moving subject and a legible outcome. Avoid text-only slides. Fit the drawing to each aspect.
Use identical short mark IDs within each pair of layouts. Local enter and settle run from 0 to 1
within that cutaway. Establish the first object at 0, complete the action by 0.8.
Each host line lasts {seconds:.1} seconds. Write one short self-contained sentence per turn,
up to {words} words, ending with punctuation. No fragments. Explain the central idea directly.
For labels use type only. Its y coordinate is the baseline and size is a fraction of 1080 pixels.
Leave at least 0.20 vertical space between text baselines in landscape, 0.12 in portrait.
Never overlap text, diagrams or arrows. Include operators between quantities. Use large bold values.
Use captions as short chapter titles for the control panel. Avoid repeating them in the graphic.
Define the concept clearly, demonstrate it concretely and finish with a takeaway."
    )
}

// Ask for the dialogue once, and only ask for artwork where it can be seen.
pub fn constrain(schema: &mut Value, duration: f64) {
    let props = &mut schema["properties"];
    let caption = json!({"type":"string","minLength":1,"maxLength":30});
    let host = json!({"type":"object","additionalProperties":false,
        "properties":{"text":{"type":"string","minLength":1,"maxLength":76,"pattern":"^.+[.!?]$"},"caption":caption},
        "required":["text","caption"]});
    let mut graphic = json!({"type":"object","additionalProperties":false,
        "properties":{"caption":caption,"return":host},
        "required":["caption","portrait","landscape","return"]});
    for layout in ["portrait", "landscape"] {
        let mut objects = props[layout].take();
        objects["minItems"] = json!(1);
        objects["maxItems"] = json!(14);
        let kinds = &mut objects["items"]["anyOf"];
        kinds[0]["properties"]["kind"]["enum"] = json!(["type"]);
        kinds[1]["properties"]["kind"]["enum"]
            .as_array_mut()
            .unwrap()
            .retain(|k| k != "astronaut");
        graphic["properties"][layout] = objects;
    }
    let n = count(duration);
    *props = json!({"title":props["title"],"style":props["style"],"opening":host,
        "cutaways":{"type":"array","minItems":n,"maxItems":n,"items":graphic}});
    schema["required"] = json!(["title", "style", "opening", "cutaways"]);
}

fn layer(id: String, kind: &str, text: &Value, rect: [f64; 4], start: f64, end: f64) -> Value {
    let [x, y, width, height] = rect;
    json!({"id":id,"kind":kind,"text":text,"role":"ink","x":x,"y":y,"width":width,"height":height,
        "size":0.1,"motion":"cut","enter":start,"settle":start,"exit":end})
}

pub fn compile(program: &mut Value, duration: f64) -> StudioResult<()> {
    if !program["opening"].is_object() {
        return Err("The presenter sequence needs an opening line.".into());
    }
    let opening = program["opening"].take();
    let cuts = program["cutaways"].take();
    let cuts = cuts
        .as_array()
        .filter(|list| list.len() == count(duration))
        .ok_or("The presenter sequence is incomplete.")?;
    let props = program.as_object_mut().ok_or("Missing drawing program.")?;
    props.remove("opening");
    props.remove("cutaways");
    // A demonstration gets 50% more time than a presenter line.
    let total = 2 + 5 * cuts.len();
    let at = |tick: usize| tick as f64 / total as f64;
    for layout in ["portrait", "landscape"] {
        let (body, words) = if layout == "portrait" {
            ([0.12, 0.31, 0.76, 0.69], [0.045, 0.025, 0.91, 0.26])
        } else {
            ([0.04, 0.045, 0.28, 0.955], [0.35, 0.085, 0.605, 0.83])
        };
        let mut marks = Vec::new();
        let mut host = &opening;
        for i in 0..=cuts.len() {
            let start = at(i * 5);
            let end = at(i * 5 + 2);
            marks.push(layer(
                format!("presenter-{i}"),
                "astronaut",
                &json!(""),
                body,
                start,
                end,
            ));
            marks.push(layer(
                format!("line-{i}"),
                "speech",
                &host["text"],
                words,
                start,
                end,
            ));
            marks.push(layer(
                format!("host-cue-{i}"),
                "cue",
                &host["caption"],
                [0.; 4],
                start,
                end,
            ));
            let Some(cut) = cuts.get(i) else { break };
            let next = at(i * 5 + 5);
            marks.push(layer(
                format!("graphic-cue-{i}"),
                "cue",
                &cut["caption"],
                [0.; 4],
                end,
                next,
            ));
            let objects = cut[layout]
                .as_array()
                .filter(|l| !l.is_empty())
                .ok_or("Missing illustration.")?;
            // Anchor the first reveal to the cut even if a draft begins with a pause.
            let first = objects
                .iter()
                .filter_map(|m| m["enter"].as_f64())
                .reduce(f64::min)
                .unwrap_or(0.);
            for source in objects {
                let mut mark = source.clone();
                mark["id"] = json!(format!(
                    "g{i}-{}",
                    source["id"].as_str().unwrap_or_default()
                ));
                for key in ["enter", "settle"] {
                    let time = source[key]
                        .as_f64()
                        .filter(|t| (0.0..=1.0).contains(t))
                        .ok_or("Invalid illustration timing.")?;
                    mark[key] = json!(if time == first {
                        end
                    } else {
                        (end + (next - end) * time).min(next)
                    });
                }
                mark["exit"] = json!(next);
                marks.push(mark);
            }
            host = &cut["return"];
        }
        props.insert(layout.into(), Value::Array(marks));
    }
    Ok(())
}
