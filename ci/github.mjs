// The few calls to the GitHub API that the pipeline needs. The token comes from the workflow.
const { GITHUB_API_URL = 'https://api.github.com', GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;

async function request(method, path, body) {
  const response = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    const error = new Error(`GitHub answered ${response.status} to ${method} ${path}: ${await response.text()}`);
    throw Object.assign(error, { status: response.status });
  }
  return response.json();
}

export const get = (path) => request('GET', path);

export async function getAll(path) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const next = await get(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    items.push(...next);
    if (next.length < 100) return items;
  }
}

async function ensureLabel(name, color) {
  try {
    await request('POST', '/labels', { name, color });
  } catch (error) {
    // 422: it already exists.
    if (error.status !== 422) throw error;
  }
}

/** Opens each issue once: the title identifies it. A closed one opens again only if `reopen` says so. */
export async function openIssues(issues, label, color, { reopen }) {
  if (issues.length === 0) return;
  await ensureLabel(label, color);
  const existing = await getAll(`/issues?state=${reopen ? 'open' : 'all'}&labels=${encodeURIComponent(label)}`);
  const titles = new Set(existing.map(({ title }) => title));
  for (const { title, body } of issues) {
    if (titles.has(title)) {
      console.log(`already open: ${title}`);
      continue;
    }
    const { html_url } = await request('POST', '/issues', { title, body, labels: [label] });
    console.log(`opened: ${title} ${html_url}`);
  }
}
