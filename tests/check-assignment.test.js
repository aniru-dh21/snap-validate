/**
 * Tests for the pull request assignment check
 * (.github/scripts/check-assignment.js, run by
 * .github/workflows/assignment-check.yml).
 */
const run = require('../.github/scripts/check-assignment');
const { decide, closingMessage, linkedIssuesFromBody, isSmallDocsChange } = run;

const codeFile = {
  filename: 'src/validators/email.js',
  additions: 10,
  deletions: 2
};
const base = {
  author: 'ana',
  authorType: 'User',
  association: 'CONTRIBUTOR',
  files: [codeFile]
};

describe('assignment check: decide()', () => {
  test('passes when the author is assigned to every linked issue', () => {
    const issues = [
      { number: 5, assignees: ['Ana'], authorCommented: true },
      { number: 6, assignees: ['bob', 'ana'], authorCommented: false }
    ];
    expect(decide({ ...base, issues })).toEqual({
      action: 'pass',
      reason: 'assigned'
    });
  });

  test('closes when no issue is linked', () => {
    expect(decide({ ...base, issues: [] })).toEqual({
      action: 'close',
      reason: 'no-linked-issue'
    });
  });

  test('closes when the issue is assigned to someone else', () => {
    const issues = [{ number: 5, assignees: ['bob'], authorCommented: true }];
    expect(decide({ ...base, issues })).toEqual({
      action: 'close',
      reason: 'assigned-to-someone-else',
      issue: 5
    });
  });

  test('closes when the author asked but was not assigned yet', () => {
    const issues = [{ number: 5, assignees: [], authorCommented: true }];
    expect(decide({ ...base, issues }).reason).toBe('commented-not-assigned');
  });

  test('closes when the author never commented on the issue', () => {
    const issues = [{ number: 5, assignees: [], authorCommented: false }];
    expect(decide({ ...base, issues }).reason).toBe('not-commented');
  });

  test('closes when only one of several linked issues is assigned to the author', () => {
    const issues = [
      { number: 5, assignees: ['ana'], authorCommented: true },
      { number: 6, assignees: [], authorCommented: false }
    ];
    expect(decide({ ...base, issues })).toMatchObject({
      action: 'close',
      issue: 6
    });
  });

  test.each(['OWNER', 'MEMBER', 'COLLABORATOR'])('skips %s', (association) => {
    expect(decide({ ...base, association, issues: [] }).action).toBe('skip');
  });

  test.each(['CONTRIBUTOR', 'FIRST_TIME_CONTRIBUTOR', 'FIRST_TIMER', 'NONE'])(
    'checks %s',
    (association) => {
      expect(decide({ ...base, association, issues: [] }).action).toBe('close');
    }
  );

  test('skips bots such as Dependabot', () => {
    expect(decide({ ...base, authorType: 'Bot', issues: [] }).reason).toBe(
      'bot'
    );
  });

  test('skips a small Markdown-only fix with no issue', () => {
    const files = [{ filename: 'README.md', additions: 1, deletions: 1 }];
    expect(decide({ ...base, files, issues: [] }).reason).toBe(
      'small-docs-change'
    );
  });
});

describe('assignment check: isSmallDocsChange()', () => {
  test('counts up to 6 changed lines in Markdown files', () => {
    expect(
      isSmallDocsChange([{ filename: 'README.md', additions: 3, deletions: 3 }])
    ).toBe(true);
    expect(
      isSmallDocsChange([{ filename: 'README.md', additions: 4, deletions: 3 }])
    ).toBe(false);
  });

  test('does not count a change that touches code', () => {
    expect(
      isSmallDocsChange([
        { filename: 'README.md', additions: 1, deletions: 0 },
        { filename: 'src/index.js', additions: 1, deletions: 0 }
      ])
    ).toBe(false);
  });

  test('does not count an empty file list', () => {
    expect(isSmallDocsChange([])).toBe(false);
  });
});

describe('assignment check: linkedIssuesFromBody()', () => {
  const parse = (body) => [
    ...linkedIssuesFromBody(body, 'aniru-dh21', 'snap-validate')
  ];

  test('reads the closing keywords GitHub supports', () => {
    expect(
      parse(
        'Closes #1. fixes #2, Resolved #3, close: #4, FIXED #5, resolves #6'
      )
    ).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test('reads full links to this repository only', () => {
    expect(
      parse(
        'Fixes https://github.com/aniru-dh21/snap-validate/issues/7 and fixes https://github.com/someone/else/issues/8'
      )
    ).toEqual([7]);
  });

  test('reads "Part of" for a shared issue the pull request should not close', () => {
    expect(parse('Part of #129 (Switzerland)')).toEqual([129]);
    expect(parse('part  of: #129')).toEqual([129]);
    expect(
      parse('Part of https://github.com/aniru-dh21/snap-validate/issues/129')
    ).toEqual([129]);
  });

  test('does not read "part" without "of" as a link', () => {
    expect(parse('part #129')).toEqual([]);
  });

  test('ignores mentions without a closing keyword', () => {
    expect(parse('Related to #9, see #10')).toEqual([]);
    expect(parse('prefixes #11')).toEqual([]);
  });

  test('handles an empty description', () => {
    expect(parse(null)).toEqual([]);
    expect(parse('')).toEqual([]);
  });
});

describe('assignment check: closingMessage()', () => {
  test.each([
    ['no-linked-issue', undefined, 'link an issue'],
    ['no-linked-issue', undefined, 'Part of #<number>'],
    ['assigned-to-someone-else', 5, 'already assigned to another contributor'],
    ['commented-not-assigned', 5, "haven't been assigned yet"],
    ['not-commented', 5, 'Please comment on #5']
  ])('%s explains what to do', (reason, issue, text) => {
    const message = closingMessage({ author: 'ana', reason, issue });
    expect(message).toContain('@ana');
    expect(message).toContain(text);
    expect(message).toContain('CONTRIBUTING.md#working-on-an-issue');
    expect(message).not.toContain('undefined');
  });
});

describe('assignment check: run()', () => {
  // A stand-in for the GitHub client that actions/github-script provides.
  const makeGithub = ({
    files = [codeFile],
    linked = [],
    issues = {},
    comments = {},
    graphqlError = false
  } = {}) => {
    const calls = { comment: [], labels: [], update: [] };
    const listFiles = jest.fn();
    const listComments = jest.fn();
    const github = {
      paginate: jest.fn(async (method, params) => {
        if (method === listFiles) return files;
        if (method === listComments) return comments[params.issue_number] || [];
        throw new Error('unexpected paginate call');
      }),
      graphql: jest.fn(async () => {
        if (graphqlError) throw new Error('GraphQL is down');
        return {
          repository: {
            pullRequest: {
              closingIssuesReferences: {
                nodes: linked.map((number) => ({ number }))
              }
            }
          }
        };
      }),
      rest: {
        pulls: {
          listFiles,
          update: jest.fn(async (params) => calls.update.push(params))
        },
        issues: {
          listComments,
          get: jest.fn(async ({ issue_number: number }) => {
            if (!issues[number]) {
              const error = new Error('Not Found');
              error.status = 404;
              throw error;
            }
            return { data: issues[number] };
          }),
          createComment: jest.fn(async (params) => calls.comment.push(params)),
          addLabels: jest.fn(async (params) => calls.labels.push(params))
        }
      }
    };
    return { github, calls };
  };
  const core = { info: jest.fn(), warning: jest.fn() };
  const makeContext = ({
    action = 'opened',
    sender = 'ana',
    body = '',
    association = 'CONTRIBUTOR'
  } = {}) => ({
    repo: { owner: 'aniru-dh21', repo: 'snap-validate' },
    payload: {
      action,
      sender: { login: sender },
      pull_request: {
        number: 120,
        body,
        author_association: association,
        user: { login: 'ana', type: 'User' }
      }
    }
  });

  test('leaves an assigned contributor’s pull request open', async () => {
    const { github, calls } = makeGithub({
      linked: [5],
      issues: { 5: { assignees: [{ login: 'ana' }] } }
    });
    const result = await run({ github, context: makeContext(), core });
    expect(result.action).toBe('pass');
    expect(calls.update).toEqual([]);
    expect(calls.comment).toEqual([]);
  });

  test('comments, labels and closes when the author is not assigned', async () => {
    const { github, calls } = makeGithub({
      issues: { 5: { assignees: [] } },
      comments: { 5: [{ user: { login: 'ana' } }] }
    });
    const result = await run({
      github,
      context: makeContext({ body: 'Closes #5' }),
      core
    });
    expect(result).toMatchObject({
      action: 'close',
      reason: 'commented-not-assigned',
      issue: 5
    });
    expect(calls.comment[0].body).toContain("haven't been assigned yet");
    expect(calls.labels[0].labels).toEqual(['needs-assignment']);
    expect(calls.update[0]).toMatchObject({
      pull_number: 120,
      state: 'closed'
    });
  });

  test('still closes if adding the label fails', async () => {
    const { github, calls } = makeGithub();
    github.rest.issues.addLabels.mockRejectedValueOnce(
      new Error('no permission')
    );
    const result = await run({ github, context: makeContext(), core });
    expect(result.reason).toBe('no-linked-issue');
    expect(calls.update).toHaveLength(1);
  });

  test('skips when a maintainer reopens the pull request', async () => {
    const { github, calls } = makeGithub();
    const result = await run({
      github,
      context: makeContext({ action: 'reopened', sender: 'aniru-dh21' }),
      core
    });
    expect(result.reason).toBe('reopened-by-maintainer');
    expect(github.paginate).not.toHaveBeenCalled();
    expect(calls.update).toEqual([]);
  });

  test('checks again when the author reopens it', async () => {
    const { github } = makeGithub({
      linked: [5],
      issues: { 5: { assignees: [{ login: 'ana' }] } }
    });
    const result = await run({
      github,
      context: makeContext({ action: 'reopened', sender: 'ana' }),
      core
    });
    expect(result.action).toBe('pass');
  });

  test('passes a contributor assigned to a shared issue linked with "Part of"', async () => {
    const { github, calls } = makeGithub({
      issues: { 129: { assignees: [{ login: 'Surgoz' }, { login: 'ana' }] } }
    });
    const result = await run({
      github,
      context: makeContext({ body: 'Part of #129' }),
      core
    });
    expect(result.action).toBe('pass');
    expect(calls.update).toEqual([]);
  });

  test('ignores linked numbers that are pull requests or do not exist', async () => {
    const { github } = makeGithub({
      issues: { 7: { assignees: [], pull_request: {} } }
    });
    const result = await run({
      github,
      context: makeContext({ body: 'Fixes #7, fixes #999' }),
      core
    });
    expect(result.reason).toBe('no-linked-issue');
  });

  test('falls back to the description when GraphQL fails', async () => {
    const { github } = makeGithub({
      graphqlError: true,
      issues: { 5: { assignees: [{ login: 'ana' }] } }
    });
    const result = await run({
      github,
      context: makeContext({ body: 'Resolves #5' }),
      core
    });
    expect(result.action).toBe('pass');
    expect(core.warning).toHaveBeenCalled();
  });

  test('skips maintainers without calling the API', async () => {
    const { github, calls } = makeGithub();
    const result = await run({
      github,
      context: makeContext({ association: 'OWNER' }),
      core
    });
    expect(result).toEqual({ action: 'skip', reason: 'maintainer' });
    expect(github.paginate).not.toHaveBeenCalled();
    expect(github.graphql).not.toHaveBeenCalled();
    expect(calls.update).toEqual([]);
  });
});
