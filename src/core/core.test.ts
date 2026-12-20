import { describe, expect, it } from 'vitest';
import { diffEnv } from './diff';
import {
  generateJsonSchema,
  generatePydanticSchema,
  generateZodSchema,
  inferSchema,
  inferValueType,
} from './generators';
import { generateEnvExample, maskValue, parseEnv } from './parser';
import { calculateShannonEntropy, scanEnv } from './scanner';

describe('parseEnv', () => {
  it('parses comments, blanks, exports, quotes, escapes, and inline comments', () => {
    const input = [
      '# Database config',
      '',
      'export APP_NAME="EnvShield Web"',
      'ESCAPED="line1\\nline2 \\"ok\\""',
      "LITERAL='raw\\nvalue'",
      'WEBHOOK_URL=https://hooks.example.com/a#frag # keep comment',
      'EMPTY_VAL=',
    ].join('\n');

    const parsed = parseEnv(input);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.entries).toHaveLength(5);

    expect(parsed.map.get('APP_NAME')?.hasExport).toBe(true);
    expect(parsed.map.get('APP_NAME')?.value).toBe('EnvShield Web');
    expect(parsed.map.get('ESCAPED')?.value).toBe('line1\nline2 "ok"');
    expect(parsed.map.get('LITERAL')?.value).toBe('raw\\nvalue');
    expect(parsed.map.get('WEBHOOK_URL')?.value).toBe('https://hooks.example.com/a#frag');
    expect(parsed.map.get('WEBHOOK_URL')?.inlineComment).toBe('# keep comment');
    expect(parsed.map.get('EMPTY_VAL')?.value).toBe('');
  });

  it('handles multiline quoted values and tracks exact start/end lines', () => {
    const input = [
      'FOO=bar',
      'CERT="line-1',
      'line-2',
      'line-3"',
      'AFTER=yes',
    ].join('\n');

    const parsed = parseEnv(input);
    const cert = parsed.map.get('CERT');
    expect(cert?.isMultiline).toBe(true);
    expect(cert?.line).toBe(2);
    expect(cert?.endLine).toBe(4);
    expect(cert?.value).toBe('line-1\nline-2\nline-3');
    expect(parsed.map.get('AFTER')?.line).toBe(5);
  });

  it('detects duplicate keys and malformed lines', () => {
    const input = [
      'PORT=3000',
      'BROKEN_LINE',
      '123INVALID=foo',
      'PORT=8080',
    ].join('\n');

    const parsed = parseEnv(input);
    expect(parsed.duplicateKeys).toEqual([{ key: 'PORT', lines: [1, 4] }]);
    expect(parsed.map.get('PORT')?.value).toBe('8080');
    expect(parsed.errors).toHaveLength(2);
    expect(parsed.errors[0].line).toBe(2);
    expect(parsed.errors[1].line).toBe(3);
  });

  it('generates safe .env.example preserving comments and redacting secrets', () => {
    const fakeStripe = ['sk', 'live', '51FakeKey9876543210abcdef'].join('_');
    const input = [
      '# App',
      'NODE_ENV=production',
      'PORT=8080',
      `STRIPE_SECRET_KEY=${fakeStripe} # Billing`,
      '',
      'export DEBUG=true',
    ].join('\n');

    const parsed = parseEnv(input);
    const scan = scanEnv(parsed);
    const example = generateEnvExample(parsed, scan.findings);

    expect(example.content).toContain('# App');
    expect(example.content).toContain('NODE_ENV=production');
    expect(example.content).toContain('PORT=8080');
    expect(example.content).toContain('export DEBUG=true');
    expect(example.content).toContain('# Billing');
    expect(example.content).not.toContain(fakeStripe);
    expect(example.redactedCount).toBe(1);
  });

  it('masks sensitive values safely', () => {
    expect(maskValue('')).toBe('(empty)');
    expect(maskValue('abc')).toBe('••••');
    expect(maskValue('abcdefgh')).toBe('ab••••');
    expect(maskValue('superlongsecretvalue')).toBe('supe••••••••ue');
  });
});

describe('scanner & entropy detector', () => {
  it('computes Shannon entropy accurately', () => {
    expect(calculateShannonEntropy('')).toBe(0);
    expect(calculateShannonEntropy('aaaaaaaaaa')).toBe(0);
    expect(calculateShannonEntropy('ab')).toBe(1);
    const randomLike = calculateShannonEntropy('aZ9kL2pQ7wX4mN8vR1tB5yC3dE6fG0hJ');
    expect(randomLike).toBeGreaterThan(4.5);
  });

  it('flags known secret patterns, DB credentials, weak secrets, and misconfigurations', () => {
    const fakeAws = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
    const fakeGh = ['ghp', 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4'].join('_');
    const fakeDb = ['postgres', '://admin:', 'S3cr3tPass!', '@db.prod.example.com:5432/prod'].join('');
    const fakeOpenAi = ['sk', 'proj', 'AbCdEfGhIjKlMnOpQrStUvWxYz12'].join('-');
    const fakeKey = '-----BEGIN ' + 'PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----';

    const input = [
      `AWS_ACCESS_KEY_ID=${fakeAws}`,
      `GITHUB_TOKEN=${fakeGh}`,
      `OPENAI_API_KEY=${fakeOpenAi}`,
      `DATABASE_URL=${fakeDb}`,
      `TLS_KEY="${fakeKey}"`,
      'JWT_SECRET=supersecret',
      'DEBUG=true',
      'CORS_ORIGINS=*',
      'NEXT_PUBLIC_API_SECRET=real-secret-value-1234',
      'API_ENDPOINT=http://api.example.com',
      'PORT=3000',
      'PORT=4000',
    ].join('\n');

    const parsed = parseEnv(input);
    const result = scanEnv(parsed);
    const rules = new Set(result.findings.map((f) => f.ruleId));

    expect(rules.has('aws-access-key')).toBe(true);
    expect(rules.has('github-token')).toBe(true);
    expect(rules.has('openai-api-key')).toBe(true);
    expect(rules.has('db-connection-credentials')).toBe(true);
    expect(rules.has('private-key')).toBe(true);
    expect(rules.has('weak-secret')).toBe(true);
    expect(rules.has('debug-enabled')).toBe(true);
    expect(rules.has('wildcard-cors')).toBe(true);
    expect(rules.has('public-prefix-secret')).toBe(true);
    expect(rules.has('insecure-http-url')).toBe(true);
    expect(rules.has('duplicate-key')).toBe(true);
    expect(result.summary.critical).toBeGreaterThanOrEqual(6);
    expect(result.summary.warning).toBeGreaterThanOrEqual(3);
    expect(result.summary.info).toBeGreaterThanOrEqual(2);
  });

  it('flags unknown high-entropy secrets and avoids false positives on normal URLs', () => {
    const input = [
      'MY_CUSTOM_SIGNING_VALUE=9xQ2mK7vL4pW8zR1tN6bC3yF5hJ0dG',
      'APP_URL=https://docs.example.com/reference/very/long/path/to/getting-started',
      'PLACEHOLDER_KEY=your_api_key_here',
    ].join('\n');

    const parsed = parseEnv(input);
    const result = scanEnv(parsed);

    expect(result.findings.some((f) => f.key === 'MY_CUSTOM_SIGNING_VALUE' && f.ruleId === 'high-entropy-value')).toBe(true);
    expect(result.findings.some((f) => f.key === 'APP_URL')).toBe(false);
    expect(result.findings.some((f) => f.key === 'PLACEHOLDER_KEY')).toBe(false);
  });
});

describe('diffEnv', () => {
  it('detects missing, extra, changed, type-mismatch, and identical keys', () => {
    const left = parseEnv(
      [
        'PORT=3000',
        'DEBUG=true',
        'LOG_LEVEL=debug',
        'LOCAL_ONLY=1',
        'SHARED=same',
      ].join('\n'),
    );
    const right = parseEnv(
      [
        'PORT=not_a_number',
        'DEBUG=false',
        'LOG_LEVEL=warn',
        'PROD_ONLY=yes',
        'SHARED=same',
      ].join('\n'),
    );

    const diff = diffEnv(left, right);
    const byKey = new Map(diff.items.map((item) => [item.key, item]));

    expect(byKey.get('LOCAL_ONLY')?.status).toBe('missing');
    expect(byKey.get('PROD_ONLY')?.status).toBe('extra');
    expect(byKey.get('PORT')?.status).toBe('type-mismatch');
    expect(byKey.get('PORT')?.leftType).toBe('port');
    expect(byKey.get('PORT')?.rightType).toBe('string');
    expect(byKey.get('DEBUG')?.status).toBe('changed');
    expect(byKey.get('SHARED')?.status).toBe('identical');
    expect(diff.summary).toEqual({
      total: 6,
      missing: 1,
      extra: 1,
      changed: 2,
      typeMismatch: 1,
      identical: 1,
    });
  });
});

describe('schema inference & generators', () => {
  it('infers port, url, email, boolean, number, enum, and string types', () => {
    expect(inferValueType('PORT', '5432').type).toBe('port');
    expect(inferValueType('PORT', '99999').type).toBe('number');
    expect(inferValueType('APP_URL', 'https://example.com').type).toBe('url');
    expect(inferValueType('SUPPORT_EMAIL', 'ops@example.com').type).toBe('email');
    expect(inferValueType('DEBUG', 'true').type).toBe('boolean');
    expect(inferValueType('RATE_LIMIT', '12.5').type).toBe('number');
    expect(inferValueType('NODE_ENV', 'production').type).toBe('enum');
    expect(inferValueType('APP_NAME', 'EnvShield').type).toBe('string');
  });

  it('generates Zod, Pydantic, and JSON Schema outputs cleanly', () => {
    const parsed = parseEnv(
      [
        'NODE_ENV=production',
        'PORT=8080',
        'DEBUG=false',
        'APP_URL=https://app.example.com',
        'ADMIN_EMAIL=admin@example.com',
        'OPTIONAL_FLAG=',
        'RATE_LIMIT=1.5',
      ].join('\n'),
    );

    const fields = inferSchema(parsed);

    const zod = generateZodSchema(fields);
    expect(zod).toContain("import { z } from 'zod'");
    expect(zod).toContain('PORT: z.coerce.number().int().min(1).max(65535).default(8080)');
    expect(zod).toContain('APP_URL: z.string().url()');
    expect(zod).toContain('ADMIN_EMAIL: z.string().email()');
    expect(zod).toContain('OPTIONAL_FLAG: z.string().optional()');
    expect(zod).toContain('envSchema.parse(process.env)');

    const pydantic = generatePydanticSchema(fields);
    expect(pydantic).toContain('class Settings(BaseSettings):');
    expect(pydantic).toContain('port: int = Field(default=8080, ge=1, le=65535)');
    expect(pydantic).toContain('app_url: AnyUrl');
    expect(pydantic).toContain('admin_email: EmailStr');
    expect(pydantic).toContain('optional_flag: Optional[str]');
    expect(pydantic).toContain('rate_limit: float');

    const jsonSchema = JSON.parse(generateJsonSchema(fields));
    expect(jsonSchema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(jsonSchema.properties.PORT).toMatchObject({ type: 'integer', minimum: 1, maximum: 65535 });
    expect(jsonSchema.properties.APP_URL).toMatchObject({ type: 'string', format: 'uri' });
    expect(jsonSchema.properties.ADMIN_EMAIL).toMatchObject({ type: 'string', format: 'email' });
    expect(jsonSchema.required).toContain('PORT');
    expect(jsonSchema.required).not.toContain('OPTIONAL_FLAG');
  });
});
