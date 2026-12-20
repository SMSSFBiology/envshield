import { maskValue } from './parser';
import type { Finding, ParsedEnvFile, ScanResult, Severity } from './types';

interface SecretPatternRule {
  id: string;
  title: string;
  severity: Severity;
  regex: RegExp;
  description: string;
  suggestion: string;
  placeholder: string;
}

/**
 * Compute Shannon entropy in bits per character.
 */
export function calculateShannonEntropy(value: string): number {
  if (!value || value.length === 0) return 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  const len = value.length;
  for (const count of counts.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(2));
}

const SECRET_RULES: SecretPatternRule[] = [
  {
    id: 'aws-access-key',
    title: 'AWS Access Key ID',
    severity: 'critical',
    regex: /\b(AKIA|ASIA|AROA|AIDA)[0-9A-Z]{16}\b/,
    description: 'Detected an AWS IAM access key identifier that grants programmatic cloud access.',
    suggestion: 'Revoke and rotate this key in AWS IAM immediately. Prefer IAM roles or short-lived STS credentials.',
    placeholder: 'your_aws_access_key_id',
  },
  {
    id: 'openai-api-key',
    title: 'OpenAI API Key',
    severity: 'critical',
    regex: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}\b/,
    description: 'Detected an OpenAI-formatted API key capable of incurring billing charges and exposing workspace data.',
    suggestion: 'Rotate this key in the OpenAI dashboard and inject it at runtime via your secret manager.',
    placeholder: 'sk-your_openai_api_key',
  },
  {
    id: 'anthropic-api-key',
    title: 'Anthropic API Key',
    severity: 'critical',
    regex: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/,
    description: 'Detected an Anthropic API key committed inside the environment file.',
    suggestion: 'Rotate the key in the Anthropic Console and store it in an encrypted secrets vault.',
    placeholder: 'sk-ant-your_anthropic_api_key',
  },
  {
    id: 'stripe-secret-key',
    title: 'Stripe Secret or Restricted Key',
    severity: 'critical',
    regex: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/,
    description: 'Detected a Stripe secret key. Live keys allow full payment and customer data access.',
    suggestion: 'Roll the key immediately in Stripe Dashboard → Developers → API Keys and restrict scopes.',
    placeholder: 'sk_test_your_stripe_key',
  },
  {
    id: 'github-token',
    title: 'GitHub Personal Access Token',
    severity: 'critical',
    regex: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,})\b/,
    description: 'Detected a GitHub access token that could expose private repositories or CI/CD pipelines.',
    suggestion: 'Revoke this token under GitHub Settings → Developer settings and replace with fine-grained short-lived tokens.',
    placeholder: 'ghp_your_github_token',
  },
  {
    id: 'slack-token',
    title: 'Slack API Token',
    severity: 'critical',
    regex: /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/,
    description: 'Detected a Slack bot, app, or user token allowing workspace API access.',
    suggestion: 'Regenerate the token in your Slack App dashboard and rotate any dependent webhooks.',
    placeholder: 'xoxb-your_slack_token',
  },
  {
    id: 'google-api-key',
    title: 'Google Cloud API Key',
    severity: 'critical',
    regex: /\bAIza[0-9A-Za-z_-]{30,}\b/,
    description: 'Detected a Google Cloud / Firebase API key pattern.',
    suggestion: 'Restrict key usage by HTTP referrer / IP and API scope in Google Cloud Console, or rotate if exposed.',
    placeholder: 'your_google_api_key',
  },
  {
    id: 'sendgrid-key',
    title: 'SendGrid API Key',
    severity: 'critical',
    regex: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/,
    description: 'Detected a SendGrid mail-sending API key.',
    suggestion: 'Revoke and recreate with minimal Mail Send permissions in SendGrid.',
    placeholder: 'SG.your_sendgrid_api_key',
  },
  {
    id: 'private-key',
    title: 'Embedded Private Key',
    severity: 'critical',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
    description: 'Detected a PEM-encoded private cryptographic key directly in the .env file.',
    suggestion: 'Remove inline private keys from .env. Load them from a protected file mount or KMS/vault.',
    placeholder: '"-----BEGIN PRIVATE KEY-----\\nYOUR_PRIVATE_KEY\\n-----END PRIVATE KEY-----"',
  },
  {
    id: 'jwt-token',
    title: 'Hardcoded JSON Web Token (JWT)',
    severity: 'warning',
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
    description: 'Detected a signed JWT stored in environment configuration. Static JWTs often expire or leak claims.',
    suggestion: 'Mint JWTs dynamically at runtime instead of hardcoding static bearer tokens.',
    placeholder: 'your_jwt_token',
  },
];

const DB_CONNECTION_STRING_REGEX =
  /^(postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqp|sqlserver):\/\/([^:\s/@]*):([^@\s/]+)@([^\s]+)/i;

const WEAK_VALUES = new Set([
  'password',
  'password123',
  'admin',
  'admin123',
  'secret',
  'mysecret',
  'changeme',
  'change_me',
  'test',
  'testing',
  '123456',
  '12345678',
  'qwerty',
  'letmein',
  'root',
  'default',
  'dev',
  'development',
  'pass',
  'supersecret',
  'jwtsecret',
  'dev-secret',
  'local-secret',
]);

const SENSITIVE_NAME_REGEX =
  /(secret|token|password|passwd|pwd|api[_-]?key|private[_-]?key|auth|credential|webhook|signing|salt|cipher|access[_-]?key|client[_-]?secret|jwt|session[_-]?secret)/i;

const PLACEHOLDER_VALUE_REGEX =
  /^(your[_-]|replace[_-]|insert[_-]|example|placeholder|changeme|todo|<[^>]+>|\$\{[^}]+\})/i;

const URL_LIKE_REGEX = /^https?:\/\//i;
const FILE_PATH_REGEX = /^(\/|\.\/|\.\.\/|[A-Za-z]:\\)/;

export function isPlaceholderValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (PLACEHOLDER_VALUE_REGEX.test(trimmed)) return true;
  if (/x{4,}|0{6,}|\*{4,}/i.test(trimmed)) return true;
  return false;
}

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

/**
 * Scan a parsed .env file for leaked secrets, high-entropy values,
 * credentialed connection strings, weak defaults, misconfigurations,
 * duplicate keys, and syntax errors.
 */
export function scanEnv(parsed: ParsedEnvFile): ScanResult {
  const findings: Finding[] = [];
  let seq = 1;
  const nextId = () => `finding-${seq++}`;

  // 1. Syntax / parse errors
  for (const err of parsed.errors) {
    findings.push({
      id: nextId(),
      key: null,
      ruleId: 'syntax-error',
      title: 'Malformed Environment Line',
      severity: 'warning',
      category: 'syntax',
      line: err.line,
      endLine: err.line,
      matchedValuePreview: err.raw.trim().slice(0, 60),
      description: err.message,
      suggestion: 'Ensure each non-comment line uses the format KEY=value with properly closed quotes.',
    });
  }

  // 2. Duplicate keys
  for (const dup of parsed.duplicateKeys) {
    const lastLine = dup.lines[dup.lines.length - 1];
    findings.push({
      id: nextId(),
      key: dup.key,
      ruleId: 'duplicate-key',
      title: 'Duplicate Variable Key',
      severity: 'warning',
      category: 'duplicate-key',
      line: lastLine,
      endLine: lastLine,
      matchedValuePreview: `Lines ${dup.lines.join(', ')}`,
      description: `"${dup.key}" is declared ${dup.lines.length} times. Later declarations silently overwrite earlier ones.`,
      suggestion: `Remove the redundant declaration so "${dup.key}" is defined only once.`,
    });
  }

  // 3. Per-entry security and hygiene checks
  for (const entry of parsed.entries) {
    const { key, value, line, endLine } = entry;
    let patternMatched = false;

    // 3a. Regex secret pattern rules
    for (const rule of SECRET_RULES) {
      if (rule.regex.test(value)) {
        patternMatched = true;
        findings.push({
          id: nextId(),
          key,
          ruleId: rule.id,
          title: rule.title,
          severity: rule.severity,
          category: 'secret-pattern',
          line,
          endLine,
          matchedValuePreview: maskValue(value),
          entropy: calculateShannonEntropy(value),
          description: rule.description,
          suggestion: rule.suggestion,
          placeholder: rule.placeholder,
        });
      }
    }

    // 3b. Database / broker connection strings with embedded credentials
    const dbMatch = value.match(DB_CONNECTION_STRING_REGEX);
    if (dbMatch) {
      const protocol = dbMatch[1];
      const user = dbMatch[2];
      const password = dbMatch[3];
      const hostPart = dbMatch[4];
      const isPlaceholderCred =
        isPlaceholderValue(password) ||
        /^password$/i.test(password) && /localhost|127\.0\.0\.1/.test(hostPart);

      if (!isPlaceholderCred && password.length > 0) {
        patternMatched = true;
        const isLocalhost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|host\.docker\.internal)/i.test(
          hostPart,
        );
        findings.push({
          id: nextId(),
          key,
          ruleId: 'db-connection-credentials',
          title: 'Connection String with Embedded Credentials',
          severity: isLocalhost ? 'warning' : 'critical',
          category: 'connection-string',
          line,
          endLine,
          matchedValuePreview: `${protocol}://${user || 'user'}:••••@${hostPart.split('/')[0]}`,
          entropy: calculateShannonEntropy(password),
          description: isLocalhost
            ? `Local ${protocol} connection string embeds a password inline.`
            : `Remote ${protocol} connection string embeds plaintext credentials pointing to a non-local host.`,
          suggestion:
            'Keep real credentials out of versioned files. Use IAM auth or inject connection URLs via your deployment secret manager.',
          placeholder: `${protocol.toLowerCase()}://USER:PASSWORD@${isLocalhost ? 'localhost:5432' : 'db.example.com:5432'}/dbname`,
        });
      }
    }

    // 3c. Weak or default secrets on sensitive keys
    if (
      !patternMatched &&
      value.length > 0 &&
      SENSITIVE_NAME_REGEX.test(key) &&
      !isPlaceholderValue(value)
    ) {
      const normalized = value.trim().toLowerCase();
      if (WEAK_VALUES.has(normalized) || value.length < 12) {
        findings.push({
          id: nextId(),
          key,
          ruleId: 'weak-secret',
          title: 'Weak or Short Secret Value',
          severity: 'warning',
          category: 'weak-secret',
          line,
          endLine,
          matchedValuePreview: maskValue(value),
          entropy: calculateShannonEntropy(value),
          description: WEAK_VALUES.has(normalized)
            ? `"${key}" uses a well-known weak/default value that is trivially guessable.`
            : `"${key}" is only ${value.length} characters long, which falls below recommended secret length (≥ 32 chars).`,
          suggestion: 'Generate a cryptographically random value (e.g. `openssl rand -base64 32`).',
          placeholder: `your_${key.toLowerCase()}_here`,
        });
        patternMatched = true;
      }
    }

    // 3d. High Shannon entropy detector (catches unknown vendor tokens & random keys)
    if (
      !patternMatched &&
      value.length >= 20 &&
      !URL_LIKE_REGEX.test(value) &&
      !FILE_PATH_REGEX.test(value) &&
      !isPlaceholderValue(value) &&
      !/\s/.test(value)
    ) {
      const entropy = calculateShannonEntropy(value);
      const isSensitiveName = SENSITIVE_NAME_REGEX.test(key);
      const threshold = isSensitiveName ? 3.5 : 4.25;
      if (entropy >= threshold) {
        findings.push({
          id: nextId(),
          key,
          ruleId: 'high-entropy-value',
          title: 'High-Entropy Secret Candidate',
          severity: isSensitiveName ? 'critical' : 'warning',
          category: 'high-entropy',
          line,
          endLine,
          matchedValuePreview: maskValue(value),
          entropy,
          description: `"${key}" has a Shannon entropy of ${entropy} bits/char across ${value.length} characters, strongly resembling an API token, signing key, or credential.`,
          suggestion:
            'Verify whether this value is a live credential. If so, move it to your secret manager and replace with a placeholder in .env.example.',
          placeholder: `your_${key.toLowerCase()}_here`,
        });
      }
    }

    // 3e. Misconfiguration checks
    if (
      (key === 'DEBUG' || key === 'APP_DEBUG') &&
      /^(true|1|yes)$/i.test(value.trim())
    ) {
      findings.push({
        id: nextId(),
        key,
        ruleId: 'debug-enabled',
        title: 'Debug Mode Enabled',
        severity: 'info',
        category: 'misconfiguration',
        line,
        endLine,
        matchedValuePreview: value,
        description: 'Debug mode is turned on. In production, this can expose stack traces, internal paths, and environment variables.',
        suggestion: 'Ensure DEBUG is set to false in staging and production environments.',
      });
    }

    if (
      /(^|_)(CORS_ORIGINS?|ALLOW_ORIGIN|ALLOWED_ORIGINS|CORS)$/i.test(key) &&
      value.trim() === '*'
    ) {
      findings.push({
        id: nextId(),
        key,
        ruleId: 'wildcard-cors',
        title: 'Wildcard CORS Origin',
        severity: 'warning',
        category: 'misconfiguration',
        line,
        endLine,
        matchedValuePreview: '*',
        description: 'Allowing any origin (*) disables browser cross-origin isolation and may expose authenticated endpoints.',
        suggestion: 'Restrict CORS origins to an explicit comma-separated allowlist of trusted domains.',
      });
    }

    if (
      /^http:\/\//i.test(value.trim()) &&
      !/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|host\.docker\.internal)/i.test(value)
    ) {
      findings.push({
        id: nextId(),
        key,
        ruleId: 'insecure-http-url',
        title: 'Unencrypted HTTP Endpoint',
        severity: 'info',
        category: 'misconfiguration',
        line,
        endLine,
        matchedValuePreview: value.trim().slice(0, 60),
        description: `"${key}" uses plaintext HTTP to connect to a non-local host, exposing traffic to interception.`,
        suggestion: 'Upgrade the endpoint URL to HTTPS whenever supported.',
      });
    }

    if (
      /^(NEXT_PUBLIC_|VITE_|REACT_APP_|PUBLIC_)/.test(key) &&
      SENSITIVE_NAME_REGEX.test(key) &&
      value.length > 0 &&
      !isPlaceholderValue(value)
    ) {
      findings.push({
        id: nextId(),
        key,
        ruleId: 'public-prefix-secret',
        title: 'Client-Exposed Secret Variable',
        severity: 'critical',
        category: 'misconfiguration',
        line,
        endLine,
        matchedValuePreview: maskValue(value),
        description: `Variables prefixed with public bundlers (${key.split('_')[0]}_*) are embedded into client-side JavaScript bundles visible to every visitor.`,
        suggestion: 'Remove the public prefix and proxy calls that require this credential through your backend server.',
        placeholder: `your_${key.toLowerCase()}_here`,
      });
    }

    if (
      entry.quoteStyle === 'none' &&
      /\s/.test(value) &&
      !/^#/.test(value)
    ) {
      findings.push({
        id: nextId(),
        key,
        ruleId: 'unquoted-spaces',
        title: 'Unquoted Value Containing Spaces',
        severity: 'info',
        category: 'syntax',
        line,
        endLine,
        matchedValuePreview: value.slice(0, 50),
        description: 'Some shell loaders (bash `source`, Docker Compose) split unquoted values containing spaces.',
        suggestion: 'Wrap values containing spaces in double quotes for consistent cross-platform parsing.',
      });
    }
  }

  findings.sort((a, b) => {
    const rankDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (rankDiff !== 0) return rankDiff;
    return a.line - b.line;
  });

  const critical = findings.filter((f) => f.severity === 'critical').length;
  const warning = findings.filter((f) => f.severity === 'warning').length;
  const info = findings.filter((f) => f.severity === 'info').length;
  const flaggedKeys = new Set(findings.filter((f) => f.key).map((f) => f.key!));
  const passedChecks = Math.max(0, parsed.map.size - flaggedKeys.size);

  return {
    findings,
    summary: {
      total: findings.length,
      critical,
      warning,
      info,
      passedChecks,
      variableCount: parsed.map.size,
    },
  };
}
