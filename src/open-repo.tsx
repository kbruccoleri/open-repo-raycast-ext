import { List, ActionPanel, Action, Icon, showToast, Toast } from "@raycast/api";
import { readdirSync, statSync, existsSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import { execSync } from "child_process";

const CODE_DIR = join(homedir(), "code");
const JETBRAINS_PATH = join(homedir(), "Library/Application\ Support/JetBrains/Toolbox/scripts");

interface Repo {
  name: string;
  path: string;
  ide: string;
}

function pickIDE(repoPath: string): string {
  if (existsSync(join(repoPath, "go.mod"))) return "goland";
  if (existsSync(join(repoPath, "pyproject.toml")) || existsSync(join(repoPath, "requirements.txt"))) return "pycharm";
  if (existsSync(join(repoPath, "Cargo.toml"))) return "rustrover";
  return "rubymine";
}

function findRepos(): Repo[] {
  if (!existsSync(CODE_DIR)) return [];

  return readdirSync(CODE_DIR)
    .filter((name) => !name.startsWith("."))
    .map((name) => {
      const path = join(CODE_DIR, name);
      return { name, path };
    })
    .filter((entry) => {
      try {
        return statSync(entry.path).isDirectory();
      } catch {
        return false;
      }
    })
    .map(({ name, path }) => ({
      name,
      path,
      ide: pickIDE(path),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function openInIDE(repo: Repo) {
  try {
    execSync(`"${JETBRAINS_PATH}/${repo.ide}" "${repo.path}"`, {
      env: {
        ...process.env,
        PATH: `/usr/bin:/bin:${JETBRAINS_PATH}:${process.env.PATH ?? ""}`,
      },
    });
  } catch (err) {
    showToast({
      style: Toast.Style.Failure,
      title: `Couldn't open ${repo.name}`,
      message: String(err),
    });
  }
}

export default function Command() {
  const repos = findRepos();

  if (repos.length === 0) {
    return (
      <List>
        <List.EmptyView
          title="No repos found"
          description={`Looked in ${CODE_DIR}`}
          icon={Icon.Folder}
        />
      </List>
    );
  }

  return (
    <List searchBarPlaceholder="Search repos…">
      {repos.map((repo) => (
        <List.Item
          key={repo.path}
          title={repo.name}
          subtitle={repo.ide}
          icon={Icon.Code}
          accessories={[{ text: repo.path.replace(homedir(), "~") }]}
          actions={
            <ActionPanel>
              <Action
                title={`Open in ${repo.ide}`}
                icon={Icon.ArrowRight}
                onAction={() => openInIDE(repo)}
              />
              <Action.ShowInFinder path={repo.path} />
              <Action.CopyToClipboard
                title="Copy Path"
                content={repo.path}
                shortcut={{ modifiers: ["cmd"], key: "." }}
              />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
