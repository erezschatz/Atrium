import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { linux } from './linux.ts';
import { mac } from './mac.ts';

// Stand-ins for the commands Domo starts write down what they were given; the
// real ones are never run here.

const root = await mkdtemp(join(tmpdir(), 'domo-launch-'));
after(() => rm(root, { recursive: true, force: true }));

const program = async (folder: string, name: string, script: string): Promise<string> => {
  await mkdir(folder, { recursive: true });
  const path = join(folder, name);
  await writeFile(path, `#!/bin/sh\n${script}\n`);
  await chmod(path, 0o755);
  return path;
};
// Written whole and then renamed, so that what is there is all of it.
const noting = (file: string): string => `printf '%s\\n' "$(basename "$0")" "$@" "wayland=$WAYLAND_DISPLAY" > '${file}.part'; /bin/mv '${file}.part' '${file}'`;

const written = async (file: string): Promise<string[]> => {
  for (let tries = 0; tries < 200; tries += 1) {
    const text = await readFile(file, 'utf8').catch(() => undefined);
    if (text !== undefined) return text.trimEnd().split('\n');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`${file} was not written`);
};

test('Linux: an app is started in a scope of its own, with the desktop session\'s variables', async () => {
  const home = join(root, 'one');
  await mkdir(join(home, '.config', 'atrium'), { recursive: true });
  await writeFile(join(home, '.config', 'atrium', 'wayland-display'), 'WAYLAND_DISPLAY=wayland-7\nnot a setting\n');
  const out = join(home, 'out');
  await program(join(home, 'bin'), 'systemd-run', noting(out));
  const system = linux(home, { PATH: `${join(home, 'bin')}:/usr/bin:/bin` });
  const scope = ['systemd-run', '--user', '--scope', '--collect', '--quiet', '--slice=app.slice', '--'];
  await system.launch('/apps/vlc.desktop', '/films/a film.mkv');
  assert.deepEqual(await written(out), [...scope, 'gio', 'launch', '/apps/vlc.desktop', '/films/a film.mkv', 'wayland=wayland-7']);
  await rm(out);
  await system.launch('/usr/bin/vim');
  assert.deepEqual(await written(out), [...scope, '/usr/bin/vim', 'wayland=wayland-7']);
});

test('Linux without systemd: the app is started by itself, and one that is not there is said', async () => {
  const home = join(root, 'two');
  const out = join(home, 'out');
  const app = await program(join(home, 'apps'), 'viewer', noting(out));
  const system = linux(home, { PATH: join(home, 'bin') });
  // /usr/bin holds systemd-run on a Linux machine, so it is left out of PATH.
  await program(join(home, 'bin'), 'basename', 'echo viewer');
  await system.launch(app, '/a.png');
  assert.deepEqual(await written(out), ['viewer', '/a.png', 'wayland=']);
  await assert.rejects(system.launch(join(home, 'missing')), /ENOENT/);
  await assert.rejects(system.launch('vim'), /not a whole path/);
});

test('Linux: the installed apps are the entries meant to be shown, the person\'s own first', async () => {
  const home = join(root, 'three');
  const [own, system] = [join(home, '.local', 'share', 'applications'), join(home, 'system', 'applications')];
  const entry = (more: string): string => `# a comment\n[Desktop Entry]\nType=Application\n${more}\n[Desktop Action new]\nName=Other\n`;
  await mkdir(join(own, 'kde'), { recursive: true });
  await mkdir(system, { recursive: true });
  await writeFile(join(own, 'vlc.desktop'), entry('Name=My VLC\nExec=vlc %U\nComment=Plays=films'));
  await writeFile(join(own, 'kde', 'okular.desktop'), entry('Name=okular\nExec=okular'));
  await writeFile(join(own, 'gone.desktop'), entry('Name=Gone\nExec=x\nHidden=true'));
  await writeFile(join(system, 'vlc.desktop'), entry('Name=VLC\nExec=vlc'));
  await writeFile(join(system, 'gone.desktop'), entry('Name=Gone\nExec=x'));
  await writeFile(join(system, 'helper.desktop'), entry('Name=Helper\nExec=x\nNoDisplay=true'));
  await writeFile(join(system, 'absent.desktop'), entry('Name=Absent\nExec=x\nTryExec=no-such-program'));
  await writeFile(join(system, 'sh.desktop'), entry('Name=Shell\nExec=sh\nTryExec=sh'));
  await writeFile(join(system, 'link.desktop'), '[Desktop Entry]\nType=Link\nName=Link\nExec=x\n');
  const apps = await linux(home, { PATH: '/bin', XDG_DATA_DIRS: join(home, 'system') }).listApps();
  // Flatpak's own folder is always looked in, so a machine that has it may show more.
  assert.deepEqual(apps.filter((app) => app.path.startsWith(home)), [
    { name: 'My VLC', path: join(own, 'vlc.desktop'), comment: 'Plays=films' },
    { name: 'okular', path: join(own, 'kde', 'okular.desktop'), comment: undefined },
    { name: 'Shell', path: join(system, 'sh.desktop'), comment: undefined },
  ]);
});

test('macOS: `open` starts an app, `trash` takes a file, and what either refuses is said', async () => {
  const home = join(root, 'mac');
  const out = join(home, 'out');
  const open = await program(home, 'open', noting(out));
  const trash = await program(home, 'trash', noting(out));
  const system = mac(home, process.env, { open, trash, folders: [] });
  await system.launch('/Applications/Preview.app', '/a b.png');
  assert.deepEqual((await written(out)).slice(0, -1), ['open', '-a', '/Applications/Preview.app', '/a b.png']);
  await system.trash('/tmp/x/');
  assert.deepEqual((await written(out)).slice(0, -1), ['trash', '-s', '/tmp/x']);
  const failing = await program(home, 'failing', 'echo "Unable to find application" >&2; exit 1');
  const broken = mac(home, process.env, { open: failing, trash: failing, folders: [] });
  await assert.rejects(broken.launch('/Applications/None.app'), new Error('Unable to find application'));
  await assert.rejects(broken.trash('/tmp/x'), new Error('macOS could not move /tmp/x to the Trash'));
  // A program that is not an app bundle is started itself.
  await rm(out);
  await system.launch(await program(home, 'plain', noting(out)), '/a.txt');
  assert.deepEqual((await written(out)).slice(0, 2), ['plain', '/a.txt']);
});

test('macOS: the installed apps are the bundles in the app folders and one folder down', async () => {
  const folder = join(root, 'Applications');
  for (const path of ['Safari.app/Contents/Helper.app', 'Utilities/Terminal.app', 'Suite/deep/Hidden.app', 'calm.app']) {
    await mkdir(join(folder, path), { recursive: true });
  }
  const apps = await mac(root, {}, { folders: [folder, join(root, 'missing')] }).listApps();
  assert.deepEqual(apps.map((app) => [app.name, app.path.slice(folder.length)]), [
    ['calm', '/calm.app'], ['Safari', '/Safari.app'], ['Terminal', '/Utilities/Terminal.app'],
  ]);
});
