// @effect-diagnostics nodeBuiltinImport:off - Drives the generated installer against a local GitHub fixture.
import { CLI_COMMAND_NAME, cliArchiveFileName } from "@t3tools/shared/cliRelease";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as NodeChildProcess from "node:child_process";
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodeHttp from "node:http";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { forkInstaller, type InstallerName } from "./fork-build-installers.ts";
import { FORK_BRAND } from "./lib/fork/brand.ts";

const upstream = (name: InstallerName) =>
  NodeFSP.readFile(NodePath.resolve(import.meta.dirname, name), "utf8");

/** pinnedRuntime.ts's posixLauncherScript: what `not3 install`/`update` read back and replace. */
const launcherScript = (executable: string) =>
  `#!/bin/sh\nexec '${executable.replaceAll("'", "'\\''")}' "$@"\n`;

describe("fork installers", () => {
  it("download the archives the release publishes", async () => {
    const sh = forkInstaller("install.sh", await upstream("install.sh"));
    const ps1 = forkInstaller("install.ps1", await upstream("install.ps1"));
    const shStem = /^stem="([^"]+)"$/m.exec(sh)?.[1] ?? "";
    const ps1Stem = /^\$stem = "([^"]+)"$/m.exec(ps1)?.[1] ?? "";
    expect(sh).toMatch(/^archive="\$\{stem\}\.tar\.gz"$/m);
    expect(ps1).toMatch(/^\$archive = "\$stem\.zip"$/m);
    expect(
      `${shStem.replace("${version}", "1.2.3").replace("${platform}-${arch}", "linux-x64")}.tar.gz`,
    ).toBe(cliArchiveFileName("1.2.3", "linux-x64"));
    expect(`${ps1Stem.replace("$version", "1.2.3").replace("$arch", "arm64")}.zip`).toBe(
      cliArchiveFileName("1.2.3", "win32-arm64"),
    );
    expect(ps1).toContain(`Join-Path $HOME "${FORK_BRAND.homeDirName}"`);
    expect(ps1).toContain(`Join-Path $binDir "${CLI_COMMAND_NAME}.cmd"`);
    expect(ps1).toContain(`(Join-Path $targetDir '${CLI_COMMAND_NAME}.exe')`);
    for (const script of [sh, ps1]) expect(script).not.toMatch(/t3\.codes|pingdotgg|npm install/);
  });

  it("fail when upstream drops a line they rewrite", () => {
    expect(() => forkInstaller("install.sh", "#!/bin/sh\n")).toThrow(/upstream no longer has/);
  });
});

describe.skipIf(HostProcess.Platform.defaultValue() !== "linux")("fork install.sh", () => {
  it("installs the latest release from the fork as `not3` in the fork's home", async () => {
    const root = await NodeFSP.realpath(
      await NodeFSP.mkdtemp(NodePath.join(NodeOS.tmpdir(), "not3-install-")),
    );
    const version = "1.2.3";
    const arch = HostProcess.Architecture.defaultValue() === "arm64" ? "arm64" : "x64";
    const archiveName = cliArchiveFileName(version, `linux-${arch}`);
    const stem = archiveName.replace(/\.tar\.gz$/, "");
    const server = NodeHttp.createServer();
    try {
      await NodeFSP.mkdir(NodePath.join(root, stem));
      await NodeFSP.writeFile(
        NodePath.join(root, stem, CLI_COMMAND_NAME),
        `#!/bin/sh\necho '${CLI_COMMAND_NAME} v${version}'\n`,
        { mode: 0o755 },
      );
      const archivePath = NodePath.join(root, archiveName);
      NodeChildProcess.execFileSync("tar", ["-czf", archivePath, "-C", root, stem]);
      const archive = await NodeFSP.readFile(archivePath);
      const digest = NodeCrypto.createHash("sha256").update(archive).digest("hex");
      const releases = "/HernandoR/not3code/releases";
      server.on("request", (request, response) => {
        if (request.url === `${releases}/latest` && request.headers.accept === "application/json") {
          return response.end(JSON.stringify({ tag_name: `v${version}` }, null, 2));
        }
        if (request.url === `${releases}/download/v${version}/SHA256SUMS`) {
          return response.end(`${digest}  ${archiveName}\n`);
        }
        if (request.url === `${releases}/download/v${version}/${archiveName}`) {
          return response.end(archive);
        }
        response.writeHead(404).end();
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Expected a TCP listener");
      const origin = `http://127.0.0.1:${address.port}`;
      const installer = NodePath.join(root, "install.sh");
      await NodeFSP.writeFile(
        installer,
        forkInstaller("install.sh", await upstream("install.sh")).replace(
          /https:\/\/(api\.)?github\.com/g,
          origin,
        ),
      );
      const home = NodePath.join(root, "user");
      const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => !key.startsWith("T3CODE_")),
      );
      const { code, output } = await new Promise<{ code: number | null; output: string }>(
        (resolve, reject) => {
          const child = NodeChildProcess.spawn("sh", [installer], {
            env: { ...env, HOME: home, SHELL: "/bin/sh", PATH: "/usr/bin:/bin" },
            stdio: ["ignore", "pipe", "pipe"],
          });
          let output = "";
          child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
          child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
          child.on("error", reject);
          child.on("close", (code) => resolve({ code, output }));
        },
      );
      expect(code, output).toBe(0);
      expect(output).toContain(`Installed Not3 Code ${version}`);

      const runtime = NodePath.join(home, FORK_BRAND.homeDirName, "runtime");
      const executable = NodePath.join(runtime, "versions", version, CLI_COMMAND_NAME);
      const launcher = NodePath.join(home, ".local/bin", CLI_COMMAND_NAME);
      expect(await NodeFSP.readFile(launcher, "utf8")).toBe(launcherScript(executable));
      expect(await NodeFSP.readFile(NodePath.join(runtime, "launchers"), "utf8")).toBe(
        `${launcher}\n`,
      );
      expect(
        NodeChildProcess.execFileSync(launcher, ["--version"], { encoding: "utf8" }).trim(),
      ).toBe(`${CLI_COMMAND_NAME} v${version}`);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await NodeFSP.rm(root, { recursive: true, force: true });
    }
  });
});
