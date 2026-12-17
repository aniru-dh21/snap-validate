# Contributing to Snap Validate

We love your input! We want to make contributing to Snap Validate as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features
- Becoming a maintainer

## Development Process

We use GitHub to host code, to track issues and feature requests, as well as accept pull requests.

## Working on an Issue

To avoid two people spending time on the same fix, please **get assigned before you start**:

1. **Comment on the issue** saying you'd like to work on it, for example: "I'd like to take this."
2. **Wait until the maintainer assigns you.** This is usually within a day or two. Please don't open a pull request for an issue that's assigned to someone else, or before you've been assigned.
3. **First-time contributors: one issue at a time.** Once your first pull request is merged, you're welcome to take on more.
4. **Keep the issue updated.** If there's no activity (no comment, commit or draft pull request) for **7 days** after you're assigned, the maintainer may unassign you so someone else can pick it up. If you need more time, just say so in a comment. That's always fine.
5. **Changed your mind?** Comment on the issue so it can go to someone else. No explanation needed.

If more than one pull request is opened for the same issue, the one from the assigned contributor is reviewed first. Others may be closed. Please don't take it personally; it's only to keep things fair.

**This is checked automatically.** When you open a pull request, a bot checks that you're assigned to every issue it closes (the `Closes #12` line in the description). If you're doing one part of a shared issue, such as one country of a "more countries" issue, write `Part of #12` instead, so merging your pull request doesn't close the whole issue. If you aren't, it explains why in a comment, adds the `needs-assignment` label and closes the pull request. Once you're assigned, reply on the pull request and a maintainer will reopen it; you don't need to open a new one. Maintainers, bots and small Markdown-only fixes (6 changed lines or fewer) aren't checked.

**You don't need to be assigned for:** typo fixes, broken links and other one-line documentation fixes. Open the pull request directly. If the bot closes it anyway, reply on the pull request and a maintainer will reopen it.

**Want to propose something new?** Open an issue first and wait for a reply before writing code, so we can agree on the approach.

## Pull Requests

Pull requests are the best way to propose changes to the codebase. We actively welcome your pull requests:

1. Make sure you're assigned to the issue (see [Working on an Issue](#working-on-an-issue)).
2. Fork the repo and create your branch from `main`.
3. If you've added code that should be tested, add tests.
4. If you've added or changed a validator or a regular expression, add a case to `tests/redos-stress.test.js` with long, awkward input for that pattern (see the existing cases for examples).
5. If you've changed APIs, update the documentation.
6. Ensure the test suite passes.
7. Make sure your code lints.
8. Open the pull request and link the issue (for example, "Closes #12"). The template has a short checklist to go through.

## Setting Up Development Environment

```bash
# Clone the repository
git clone https://github.com/aniru-dh21/snap-validate.git
cd snap-validate

# Install dependencies
npm install

# Run tests to make sure everything works
npm test
```

## Development Workflow

1. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Write your code
   - Add/update tests
   - Update documentation if needed

3. **Test your changes**
   ```bash
   npm test                 # Run all tests
   npm run test:watch       # Run tests in watch mode
   npm run test:coverage    # Run tests with coverage
   npm run lint             # Check for linting errors
   npm run lint:fix         # Fix linting errors automatically
   npm run format:check     # Check formatting (CI runs this)
   ```

4. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add new validator for social security numbers"
   ```

5. **Push and create PR**
   ```bash
   git push origin feature/your-feature-name
   ```

## Commit Message Convention

We use conventional commits for better changelog generation:

- `feat:` - New features
- `fix:` - Bug fixes
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting, etc.)
- `refactor:` - Code refactoring
- `test:` - Adding or updating tests
- `chore:` - Maintenance tasks

Examples:
```
feat: add credit card type detection
fix: resolve phone number validation for international formats
docs: update README with new validator examples
test: add edge cases for email validation
```

## Code Style

Formatting is handled by [Prettier](https://prettier.io/) (settings in `.prettierrc`): single quotes, semicolons, 2-space indentation and an 80-character line width. ESLint only checks for likely bugs, not formatting.

You don't need to format by hand. The pre-commit hook runs both tools on the files you commit, and you can run them yourself:

```bash
npm run format        # format all files
npm run format:check  # check formatting without changing anything (CI runs this)
npm run lint          # check for likely bugs
```

Naming: use camelCase for variables and functions and PascalCase for classes.

## Testing Guidelines

### Writing Tests

- Write tests for all new features
- Include edge cases and error conditions
- Use descriptive test names
- Group related tests using `describe` blocks

Awkward input is input that almost matches and then fails at the very end: a long run of characters the pattern accepts, followed by one it doesn't (for example `'1'.repeat(9990) + 'x'`). Stress-test cases in `tests/redos-stress.test.js` should use this kind of input, since it is the most likely to expose a slow pattern.

### Test Structure

```javascript
describe('Validator Name', () => {
  describe('valid inputs', () => {
    test('should validate correct input', () => {
      // Test implementation
    });
  });

  describe('invalid inputs', () => {
    test('should reject invalid input', () => {
      // Test implementation
    });
  });
});
```

### Coverage Requirements

- Maintain at least 95% code coverage
- All new code must have accompanying tests
- Tests should cover both happy path and error cases

## Adding New Validators

When adding a new validator, please:

1. **Add the validator function** to `src/index.js`:
   ```javascript
   validators.newValidator = (value, options = {}) => {
     // Implementation
     return new BaseValidator(value)
       .required('Field is required')
       .pattern(/regex/, 'Invalid format');
   };
   ```

2. **Write comprehensive tests** in `tests/validators.test.js`:
   ```javascript
   describe('New Validator', () => {
     test('should validate correct input', () => {
       const result = validators.newValidator('valid-input').validate();
       expect(result.isValid).toBe(true);
     });
   });
   ```

3. **Update documentation** in `README.md`:
   - Add to the "Available Validators" section
   - Include usage examples
   - Document any options

4. **Add to TypeScript definitions** (if applicable)

## Reporting Bugs

We use GitHub issues to track public bugs. Report a bug by opening a new issue.

**Great Bug Reports** tend to have:

- A quick summary and/or background
- Steps to reproduce
  - Be specific!
  - Give sample code if you can
- What you expected would happen
- What actually happens
- Notes (possibly including why you think this might be happening, or stuff you tried that didn't work)

## Feature Requests

We love feature requests! Please provide:

- **Use case**: Describe the problem you're trying to solve
- **Proposed solution**: How you envision this feature working
- **Alternatives**: Any alternative solutions you've considered
- **Examples**: Code examples of how the feature would be used

## Performance Considerations

When contributing code:

- Keep the library lightweight
- Avoid external dependencies unless absolutely necessary
- Consider performance impact of regex patterns
- Use efficient algorithms (e.g., Luhn algorithm for credit cards)

## Documentation

- Update README.md for any API changes
- Include JSDoc comments for new functions
- Add examples for new validators
- Update CHANGELOG.md for notable changes

## Release Process

Maintainers follow this process for releases:

1. Update version in `package.json`
2. Update `CHANGELOG.md`
3. Create a git tag
4. Push to GitHub
5. Create a GitHub release
6. CI/CD automatically publishes to NPM

## Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md). By participating, you agree to uphold it. To report a problem privately, see the [Enforcement](CODE_OF_CONDUCT.md#enforcement) section.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Questions?

Don't hesitate to ask questions by opening an issue with the "question" label.

Thank you for contributing to Snap Validate! 🚀
