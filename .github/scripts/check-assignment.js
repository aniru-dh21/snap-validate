/**
 * Closes pull requests from contributors who aren't assigned to the issue
 * they're working on, as CONTRIBUTING.md asks ("Working on an Issue").
 *
 * Run by .github/workflows/assignment-check.yml through actions/github-script.
 * The decision itself (`decide`) is a plain function so it can be tested
 * without GitHub: see tests/check-assignment.test.js.
 *
 * Security: the workflow runs on `pull_request_target`, which has write
 * access. This file only reads the pull request through the API; it never
 * checks out or runs code from the pull request.
 */

const CONTRIBUTING_URL =
  'https://github.com/aniru-dh21/snap-validate/blob/main/CONTRIBUTING.md#working-on-an-issue';

// Maintainers and collaborators don't need to be assigned.
const EXEMPT_ASSOCIATIONS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

// CONTRIBUTING exempts typo fixes, broken links and one-line doc fixes. A pull
// request counts as one when it only touches Markdown files and changes at
// most this many lines in total.
const SMALL_DOCS_CHANGE_LINES = 6;

const LABEL = 'needs-assignment';

/**
 * Issue numbers a pull request body links to: "Closes #12", "fixes: #12",
 * "Resolves https://github.com/<owner>/<repo>/issues/12", and "Part of #12"
 * for a shared issue (such as one country of a "more postcode countries"
 * issue) that the pull request shouldn't close when it's merged.
 * Only this repository's issues count.
 */
function linkedIssuesFromBody(body, owner, repo) {
  const numbers = new Set();
  if (!body) {
    return numbers;
  }
  const keyword = '(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?|part\\s+of)';
  const shortRef = new RegExp(`\\b${keyword}:?\\s+#(\\d+)\\b`, 'gi');
  const urlRef = new RegExp(
    `\\b${keyword}:?\\s+https://github\\.com/([\\w.-]+)/([\\w.-]+)/issues/(\\d+)\\b`,
    'gi'
  );
  for (const match of body.matchAll(shortRef)) {
    numbers.add(Number(match[1]));
  }
  for (const match of body.matchAll(urlRef)) {
    const sameRepo =
      match[1].toLowerCase() === owner.toLowerCase() &&
      match[2].toLowerCase() === repo.toLowerCase();
    if (sameRepo) {
      numbers.add(Number(match[3]));
    }
  }
  return numbers;
}

/** True when the pull request only makes a small change to Markdown files. */
function isSmallDocsChange(files) {
  if (files.length === 0) {
    return false;
  }
  const onlyMarkdown = files.every((file) => /\.md$/i.test(file.filename));
  const changedLines = files.reduce(
    (sum, file) => sum + file.additions + file.deletions,
    0
  );
  return onlyMarkdown && changedLines <= SMALL_DOCS_CHANGE_LINES;
}

const sameLogin = (a, b) => a.toLowerCase() === b.toLowerCase();

/**
 * Decides what to do with a pull request.
 *
 * @param {object} input
 * @param {string} input.author        login of the pull request's author
 * @param {string} input.authorType    'User' or 'Bot'
 * @param {string} input.association   author_association from the webhook
 * @param {Array<{filename: string, additions: number, deletions: number}>} input.files
 * @param {Array<{number: number, assignees: string[], authorCommented: boolean}>} input.issues
 *        the issues the pull request closes
 * @returns {{ action: 'skip' | 'pass' | 'close', reason: string, issue?: number }}
 */
function decide({ author, authorType, association, files, issues }) {
  if (authorType === 'Bot') {
    return { action: 'skip', reason: 'bot' };
  }
  if (EXEMPT_ASSOCIATIONS.has(association)) {
    return { action: 'skip', reason: 'maintainer' };
  }
  if (isSmallDocsChange(files)) {
    return { action: 'skip', reason: 'small-docs-change' };
  }
  if (issues.length === 0) {
    return { action: 'close', reason: 'no-linked-issue' };
  }
  for (const issue of issues) {
    const assignedToAuthor = issue.assignees.some((login) =>
      sameLogin(login, author)
    );
    if (assignedToAuthor) {
      continue;
    }
    if (issue.assignees.length > 0) {
      return {
        action: 'close',
        reason: 'assigned-to-someone-else',
        issue: issue.number
      };
    }
    return {
      action: 'close',
      reason: issue.authorCommented
        ? 'commented-not-assigned'
        : 'not-commented',
      issue: issue.number
    };
  }
  return { action: 'pass', reason: 'assigned' };
}

/** The comment left on a pull request that is closed. */
function closingMessage({ author, reason, issue }) {
  const intro = `Thanks for your pull request, @${author}!`;
  const rule = `In this project, contributors are assigned to an issue before they open a pull request for it, so two people don't spend time on the same fix (see [Working on an Issue](${CONTRIBUTING_URL})).`;
  const reopen =
    "Once you're assigned, reply here and a maintainer will reopen this pull request. You don't need to open a new one.";
  const bodies = {
    'no-linked-issue': `This pull request doesn't link an issue, so I've closed it for now.\n\n${rule}\n\nPlease find the issue for this change (or open one), comment on it to ask to work on it, and wait to be assigned. Then add \`Closes #<number>\` to this pull request's description (or \`Part of #<number>\` if the issue is shared and this pull request only does part of it) and reply here. A maintainer will reopen it.\n\nTypo fixes, broken links and other one-line documentation fixes don't need an issue. If that's what this is, reply here and a maintainer will reopen it.`,
    'assigned-to-someone-else': `Issue #${issue} is already assigned to another contributor, so I've closed this pull request.\n\n${rule}\n\nHave a look at the other open issues labelled \`good first issue\` or \`help wanted\`, and comment on one that isn't assigned yet.`,
    'commented-not-assigned': `You've asked to work on #${issue}, but you haven't been assigned yet, so I've closed this pull request for now.\n\n${rule}\n\nThe maintainer usually replies within a day or two. ${reopen}`,
    'not-commented': `You haven't been assigned to #${issue}, so I've closed this pull request for now.\n\n${rule}\n\nPlease comment on #${issue} to ask to work on it, and wait to be assigned. ${reopen}`
  };
  return `${intro}\n\n${bodies[reason]}\n\n<sub>This comment was posted automatically by the assignment check.</sub>`;
}

/** Entry point for actions/github-script. */
async function run({ github, context, core }) {
  const { owner, repo } = context.repo;
  const pr = context.payload.pull_request;
  const author = pr.user.login;

  // A maintainer reopening a closed pull request is a decision to keep it.
  // If the author reopens it, check again (they may have been assigned since).
  const sender = context.payload.sender && context.payload.sender.login;
  if (
    context.payload.action === 'reopened' &&
    sender &&
    !sameLogin(sender, author)
  ) {
    core.info(`Reopened by ${sender}, not the author: skipping the check.`);
    return { action: 'skip', reason: 'reopened-by-maintainer' };
  }

  // Skip maintainers and bots before making any API calls.
  const early = decide({
    author,
    authorType: pr.user.type,
    association: pr.author_association,
    files: [],
    issues: [{ number: 0, assignees: [author], authorCommented: true }]
  });
  if (early.action === 'skip') {
    core.info(`#${pr.number} by ${author}: skip (${early.reason})`);
    return early;
  }

  const files = await github.paginate(github.rest.pulls.listFiles, {
    owner,
    repo,
    pull_number: pr.number,
    per_page: 100
  });

  // Issues linked in the sidebar or with a closing keyword, as GitHub sees
  // them, plus any closing keywords in the body (in case GitHub hasn't
  // processed the body yet when this runs).
  const numbers = linkedIssuesFromBody(pr.body, owner, repo);
  try {
    const result = await github.graphql(
      `query($owner: String!, $repo: String!, $number: Int!) {
        repository(owner: $owner, name: $repo) {
          pullRequest(number: $number) {
            closingIssuesReferences(first: 20) { nodes { number } }
          }
        }
      }`,
      { owner, repo, number: pr.number }
    );
    for (const node of result.repository.pullRequest.closingIssuesReferences
      .nodes) {
      numbers.add(node.number);
    }
  } catch (error) {
    core.warning(`Couldn't read linked issues from GitHub: ${error.message}`);
  }

  const issues = [];
  for (const number of numbers) {
    let issue;
    try {
      ({ data: issue } = await github.rest.issues.get({
        owner,
        repo,
        issue_number: number
      }));
    } catch (error) {
      core.warning(
        `#${number} couldn't be read (${error.status}): ignoring it.`
      );
      continue;
    }
    if (issue.pull_request) {
      continue; // "Closes #12" where #12 is a pull request, not an issue
    }
    const comments = await github.paginate(github.rest.issues.listComments, {
      owner,
      repo,
      issue_number: number,
      per_page: 100
    });
    issues.push({
      number,
      assignees: (issue.assignees || []).map((user) => user.login),
      authorCommented: comments.some(
        (comment) => comment.user && sameLogin(comment.user.login, author)
      )
    });
  }

  const decision = decide({
    author,
    authorType: pr.user.type,
    association: pr.author_association,
    files,
    issues
  });
  core.info(
    `#${pr.number} by ${author}: ${decision.action} (${decision.reason})`
  );
  if (decision.action !== 'close') {
    return decision;
  }

  await github.rest.issues.createComment({
    owner,
    repo,
    issue_number: pr.number,
    body: closingMessage({ author, ...decision })
  });
  try {
    await github.rest.issues.addLabels({
      owner,
      repo,
      issue_number: pr.number,
      labels: [LABEL]
    });
  } catch (error) {
    core.warning(`Couldn't add the "${LABEL}" label: ${error.message}`);
  }
  await github.rest.pulls.update({
    owner,
    repo,
    pull_number: pr.number,
    state: 'closed'
  });
  return decision;
}

module.exports = run;
module.exports.decide = decide;
module.exports.closingMessage = closingMessage;
module.exports.linkedIssuesFromBody = linkedIssuesFromBody;
module.exports.isSmallDocsChange = isSmallDocsChange;
