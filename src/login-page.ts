// The login's two pages, after Deno Atrium's.

const escaped = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const page = (content: string): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Atrium</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', monospace;
      background: #f0f0f0; color: #333; min-height: 100vh; padding: 1rem;
      display: flex; align-items: center; justify-content: center;
    }
    main { background: #fff; border: 1px solid #d8d8d8; border-radius: 6px; padding: 2.5rem 2.75rem; width: 360px; }
    h1 { font-size: 1.25rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #111; margin-bottom: 2rem; }
    p { font-size: 0.85rem; margin-bottom: 1.25rem; }
    .error { color: #c0392b; }
    a { color: #111; overflow-wrap: anywhere; }
    label { display: block; font-size: 0.75rem; color: #666; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 0.4rem; }
    input, button { width: 100%; border: 1px solid #d0d0d0; border-radius: 3px; color: #333; font: inherit; }
    input { background: #fafafa; padding: 0.55rem 0.75rem; margin-bottom: 1.25rem; }
    button { background: #f5f5f5; cursor: pointer; padding: 0.6rem; }
    button:hover { background: #eaeaea; }
  </style>
</head>
<body>
  <main>
    <h1>Atrium</h1>
${content}
  </main>
</body>
</html>
`;

export const loginPage = (next: string | undefined, failed: boolean): string =>
  page(`${failed ? '    <p class="error" role="alert">Wrong username or password.</p>\n' : ''}\
    <form method="post" action="/login${next === undefined ? '' : `?next=${escaped(encodeURIComponent(next))}`}">
      <label for="username">Username</label>
      <input id="username" name="username" autocomplete="username" autocapitalize="none" required autofocus>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required>
      <button>Log in</button>
    </form>`);

export const loggedInPage = (name: string, next: string | undefined): string =>
  page(`    <p>Logged in as ${escaped(name)}.</p>
${next === undefined ? '' : `    <p><a href="${escaped(next)}">Go on to ${escaped(next)}</a></p>\n`}\
    <form method="post" action="/logout"><button>Log out</button></form>`);
