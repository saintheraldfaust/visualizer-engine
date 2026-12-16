use crate::store::{error, Scene, StudioResult};
use serde_json::json;

pub fn from_brief(scene: &Scene) -> StudioResult<Option<Scene>> {
    if !scene.is_brief()
        || !scene.brief.direction.trim().is_empty()
        || !scene.brief.references.is_empty()
    {
        return Ok(None);
    }
    let script = scene.brief.narration.to_lowercase();
    let mut scene_data = serde_json::to_value(scene).map_err(error)?;
    if ["destructive interference", "phase", "earcup", "microphone"]
        .iter()
        .all(|term| script.contains(term))
    {
        scene_data["activity"] = json!("anc-explainer");
        scene_data["environment"] = json!("terminal");
        scene_data["mismatch"] = json!(180);
        scene_data["heading"] = json!({
            "portrait": ["FIGHTING NOISE","WITH NOISE"], "landscape": ["FIGHTING","NOISE WITH","NOISE"]
        });
        scene_data["directingNote"] = json!(
            "The acoustic terminal calculates the incoming and opposing waves and sums them at one listening point. The earcup sequence distinguishes the electronic control path from the sound near the ear. The Noise and Anti-noise gains and target phase are adjustable in Settings."
        );
    } else if ["uniform", "constrained", "36", "four", "shuffle"]
        .iter()
        .all(|term| script.contains(term))
    {
        scene_data["activity"] = json!("shuffle-comparison");
        scene_data["environment"] = json!("arcade");
        scene_data["seed"] = json!(731);
        scene_data["heading"] = json!({
            "portrait": ["RANDOM CAN","CLUSTER"], "landscape": ["RANDOM","CAN","CLUSTER"]
        });
        scene_data["directingNote"] = json!(
            "The arcade rack compares a seeded uniform shuffle with artist spacing. Both orders use the same 36 tracks and show the actual count of adjacent artist repeats."
        );
    } else {
        return Ok(None);
    }
    let result: Scene = serde_json::from_value(scene_data).map_err(error)?;
    result.require_composition()?;
    Ok(Some(result))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn acoustic_commission_retains_its_brief_and_delivery_settings() {
        let mut source = Scene::new_brief("test-headphones");
        let script = "**Format:** 16:9 landscape\n**Duration:** 25 seconds\n**Frame rate:** 60 FPS\nShow destructive interference in an earcup. Animate the phase and reference microphone.".to_owned();
        source.set_script("Earcup test".into(), script.clone(), String::new());
        let result = from_brief(&source).unwrap().unwrap();
        assert_eq!(result.activity, "anc-explainer");
        assert_eq!(result.aspect, "16:9");
        assert_eq!(result.frames(), 1500);
        assert_eq!(result.brief.narration, script);
        assert_eq!(result.mismatch, 180);
        source.brief.direction = "Draw a fully custom treatment.".into();
        assert!(from_brief(&source).unwrap().is_none());
    }
}
