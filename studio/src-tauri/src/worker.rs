use crate::store::{error, StudioResult};
use serde_json::Value;
use std::{
    io::{BufRead, BufReader, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
};

pub fn executable(name: &str, override_var: &str) -> StudioResult<PathBuf> {
    if let Some(value) = std::env::var_os(override_var) {
        let path = PathBuf::from(value);
        if path.is_file() {
            return Ok(path);
        }
    }
    let defaults = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"];
    if let Some(path) = defaults
        .into_iter()
        .map(Path::new)
        .map(|p| p.join(name))
        .find(|p| p.is_file())
    {
        return Ok(path);
    }
    if let Some(paths) = std::env::var_os("PATH") {
        if let Some(path) = std::env::split_paths(&paths)
            .map(|p| p.join(name))
            .find(|p| p.is_file())
        {
            return Ok(path);
        }
    }
    Err(format!(
        "Set {override_var} to the installed {name} executable."
    ))
}

pub fn codex_executable() -> StudioResult<PathBuf> {
    if let Ok(path) = executable("codex", "VISUALIZER_CODEX") {
        return Ok(path);
    }
    #[cfg(all(
        target_os = "macos",
        any(target_arch = "aarch64", target_arch = "x86_64")
    ))]
    if let Some(home) = std::env::var_os("HOME") {
        // A Finder launch can lack the PATH added by the VS Code extension.
        let bin = if cfg!(target_arch = "aarch64") {
            "bin/macos-aarch64/codex"
        } else {
            "bin/macos-x86_64/codex"
        };
        if let Ok(entries) = std::fs::read_dir(PathBuf::from(home).join(".vscode/extensions")) {
            let installed = entries.flatten().filter_map(|entry| {
                let name = entry.file_name();
                let version = name
                    .to_str()?
                    .strip_prefix("openai.chatgpt-")?
                    .split('-')
                    .next()?;
                let version: Vec<u32> = version
                    .split('.')
                    .map(str::parse)
                    .collect::<Result<_, _>>()
                    .ok()?;
                let path = entry.path().join(bin);
                path.is_file().then_some((version, path))
            });
            if let Some((_, path)) = installed.max_by(|first, second| first.0.cmp(&second.0)) {
                return Ok(path);
            }
        }
    }
    Err(
        "Codex was not found. Install the Codex CLI or the VS Code Codex extension, then retry."
            .into(),
    )
}

pub fn node(runtime: &Path) -> StudioResult<Command> {
    let executable = executable("node", "VISUALIZER_NODE")?;
    let mut command = Command::new(executable);
    command.arg(runtime.join("editorial.mjs"));
    Ok(command)
}

pub fn codex_label(path: &Path) -> &'static str {
    let resolved = path.canonicalize().unwrap_or_else(|_| path.to_owned());
    if resolved.components().any(|part| {
        part.as_os_str()
            .to_string_lossy()
            .starts_with("openai.chatgpt-")
    }) {
        "VS Code extension"
    } else {
        "Codex CLI"
    }
}

pub fn reply(output: &str) -> StudioResult<Value> {
    let value: Value = serde_json::from_str(output.trim()).map_err(error)?;
    if value["ok"] == true {
        return Ok(value["value"].clone());
    }
    Err(value["error"]
        .as_str()
        .unwrap_or("The composition worker returned an error.")
        .into())
}

pub struct Preview {
    child: Child,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
}

impl Preview {
    pub fn start(runtime: &Path) -> StudioResult<Self> {
        let mut child = node(runtime)?
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(error)?;
        let input = child.stdin.take().ok_or("The worker has no input pipe.")?;
        let output = BufReader::new(
            child
                .stdout
                .take()
                .ok_or("The worker has no output pipe.")?,
        );
        Ok(Self {
            child,
            input,
            output,
        })
    }
    pub fn request(&mut self, data: &Value) -> StudioResult<Value> {
        serde_json::to_writer(&mut self.input, data).map_err(error)?;
        self.input.write_all(b"\n").map_err(error)?;
        self.input.flush().map_err(error)?;
        let mut output = String::new();
        if self.output.read_line(&mut output).map_err(error)? == 0 {
            return Err("The composition worker stopped.".into());
        }
        reply(&output)
    }
}

impl Drop for Preview {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

pub fn export(runtime: &Path, input: &Value) -> StudioResult<Value> {
    let mut child = node(runtime)?
        .arg("export")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(error)?;
    if let Some(mut pipe) = child.stdin.take() {
        serde_json::to_writer(&mut pipe, input).map_err(error)?;
    }
    let output = child.wait_with_output().map_err(error)?;
    let text = String::from_utf8_lossy(&output.stdout);
    if text.trim().is_empty() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("The export process returned no result. {stderr}"));
    }
    reply(&text)
}
