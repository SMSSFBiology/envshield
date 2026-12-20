import type { InferredField, InferredType, ParsedEnvFile } from './types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BOOLEAN_REGEX = /^(true|false|yes|no|on|off)$/i;
const INTEGER_REGEX = /^-?\d+$/;
const NUMBER_REGEX = /^-?\d+(\.\d+)?$/;
const URL_REGEX = /^(https?|wss?|postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqp|smtp|ftp):\/\/[^\s]+$/i;
const SECRET_NAME_REGEX =
  /(secret|token|password|passwd|pwd|api[_-]?key|private[_-]?key|auth|credential|webhook|signing|salt|cipher|access[_-]?key|client[_-]?secret|jwt)/i;

const KNOWN_ENUMS: Array<{ match: RegExp; values: string[] }> = [
  { match: /^(node_env|app_env|env|environment)$/i, values: ['development', 'staging', 'production', 'test'] },
  { match: /^log_level$/i, values: ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] },
  { match: /^stripe_mode$/i, values: ['test', 'live'] },
  { match: /^storage_driver$/i, values: ['local', 's3', 'gcs', 'r2'] },
  { match: /^mail_driver$/i, values: ['smtp', 'sendgrid', 'resend', 'ses', 'console'] },
];

export function inferValueType(key: string, value: string): {
  type: InferredType;
  enumValues?: string[];
} {
  const trimmed = value.trim();

  // Check known enums first (if value matches or key is strongly enum-typed)
  for (const known of KNOWN_ENUMS) {
    if (known.match.test(key)) {
      const values = trimmed && !known.values.includes(trimmed)
        ? [...known.values, trimmed]
        : known.values;
      return { type: 'enum', enumValues: values };
    }
  }

  if (trimmed.length === 0) {
    return { type: 'string' };
  }

  if (BOOLEAN_REGEX.test(trimmed)) {
    return { type: 'boolean' };
  }

  if (INTEGER_REGEX.test(trimmed)) {
    const num = Number(trimmed);
    if (
      (/port$/i.test(key) || key.toUpperCase().includes('PORT')) &&
      num >= 1 &&
      num <= 65535
    ) {
      return { type: 'port' };
    }
    return { type: 'number' };
  }

  if (NUMBER_REGEX.test(trimmed)) {
    return { type: 'number' };
  }

  if (URL_REGEX.test(trimmed)) {
    return { type: 'url' };
  }

  if (EMAIL_REGEX.test(trimmed)) {
    return { type: 'email' };
  }

  return { type: 'string' };
}

function describeField(key: string, type: InferredType, isSecret: boolean): string {
  if (isSecret) return 'Sensitive credential (keep out of source control)';
  switch (type) {
    case 'port':
      return 'TCP port number (1–65535)';
    case 'url':
      return 'Valid connection or service URL';
    case 'email':
      return 'Email address';
    case 'boolean':
      return 'Boolean flag (true/false)';
    case 'number':
      return 'Numeric configuration value';
    case 'enum':
      return `Enumerated option for ${key}`;
    default:
      return 'String environment variable';
  }
}

export function inferSchema(parsed: ParsedEnvFile): InferredField[] {
  const fields: InferredField[] = [];
  for (const entry of parsed.map.values()) {
    const { type, enumValues } = inferValueType(entry.key, entry.value);
    const isSecret = SECRET_NAME_REGEX.test(entry.key);
    const required = entry.value.trim().length > 0;
    const defaultValue =
      !isSecret && required && entry.value.length <= 40 && !entry.isMultiline
        ? entry.value
        : null;

    fields.push({
      key: entry.key,
      sampleValue: entry.value,
      type,
      required,
      isSecret,
      defaultValue,
      enumValues,
      line: entry.line,
      description: describeField(entry.key, type, isSecret),
    });
  }
  return fields;
}

function escapeString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function escapePythonString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function isValidTsIdentifier(key: string): boolean {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key);
}

/**
 * Generate a production-ready TypeScript + Zod environment validation module.
 */
export function generateZodSchema(fields: InferredField[]): string {
  if (fields.length === 0) {
    return `import { z } from 'zod';\n\nexport const envSchema = z.object({});\n\nexport const env = envSchema.parse(process.env);\n`;
  }

  const lines: string[] = [
    `import { z } from 'zod';`,
    ``,
    `const booleanFromEnv = z`,
    `  .enum(['true', 'false', '1', '0', 'yes', 'no'])`,
    `  .transform((val) => ['true', '1', 'yes'].includes(val.toLowerCase()));`,
    ``,
    `export const envSchema = z.object({`,
  ];

  for (const field of fields) {
    const keyProp = isValidTsIdentifier(field.key) ? field.key : `'${escapeString(field.key)}'`;
    let validator = 'z.string()';

    switch (field.type) {
      case 'port':
        validator = 'z.coerce.number().int().min(1).max(65535)';
        break;
      case 'number':
        validator = 'z.coerce.number()';
        break;
      case 'boolean':
        validator = 'booleanFromEnv';
        break;
      case 'url':
        validator = 'z.string().url()';
        break;
      case 'email':
        validator = 'z.string().email()';
        break;
      case 'enum': {
        const vals = (field.enumValues ?? ['development', 'production'])
          .map((v) => `'${escapeString(v)}'`)
          .join(', ');
        validator = `z.enum([${vals}])`;
        break;
      }
      case 'string':
      default:
        validator = field.required ? 'z.string().min(1)' : 'z.string()';
        break;
    }

    if (!field.required) {
      validator += '.optional()';
    }

    if (field.defaultValue !== null && !field.isSecret && field.type === 'enum') {
      validator += `.default('${escapeString(field.defaultValue)}')`;
    } else if (field.defaultValue !== null && !field.isSecret && field.type === 'port') {
      validator += `.default(${Number(field.defaultValue)})`;
    }

    lines.push(`  ${keyProp}: ${validator},`);
  }

  lines.push(
    `});`,
    ``,
    `export type Env = z.infer<typeof envSchema>;`,
    ``,
    `export const env: Env = envSchema.parse(process.env);`,
  );

  return lines.join('\n');
}

/**
 * Generate a production-ready Python + Pydantic BaseSettings configuration class.
 */
export function generatePydanticSchema(fields: InferredField[]): string {
  const needsAnyUrl = fields.some((f) => f.type === 'url');
  const needsEmail = fields.some((f) => f.type === 'email');
  const needsLiteral = fields.some((f) => f.type === 'enum');
  const needsOptional = fields.some((f) => !f.required);

  const typingImports: string[] = [];
  if (needsLiteral) typingImports.push('Literal');
  if (needsOptional) typingImports.push('Optional');

  const pydanticImports: string[] = ['Field'];
  if (needsEmail) pydanticImports.push('EmailStr');
  if (needsAnyUrl) pydanticImports.push('AnyUrl');

  const lines: string[] = [`from functools import lru_cache`];
  if (typingImports.length > 0) {
    lines.push(`from typing import ${typingImports.join(', ')}`);
  }
  lines.push(`from pydantic import ${pydanticImports.join(', ')}`);
  lines.push(`from pydantic_settings import BaseSettings, SettingsConfigDict`);
  lines.push(``);
  lines.push(``);
  lines.push(`class Settings(BaseSettings):`);
  lines.push(`    model_config = SettingsConfigDict(`);
  lines.push(`        env_file=".env",`);
  lines.push(`        env_file_encoding="utf-8",`);
  lines.push(`        case_sensitive=False,`);
  lines.push(`        extra="ignore",`);
  lines.push(`    )`);
  lines.push(``);

  if (fields.length === 0) {
    lines.push(`    pass`);
  } else {
    for (const field of fields) {
      const pyName = field.key.toLowerCase().replace(/[^a-z0-9_]/g, '_');
      let pyType = 'str';
      const fieldArgs: string[] = [];

      switch (field.type) {
        case 'port':
          pyType = 'int';
          fieldArgs.push('ge=1', 'le=65535');
          break;
        case 'number':
          pyType = field.sampleValue.includes('.') ? 'float' : 'int';
          break;
        case 'boolean':
          pyType = 'bool';
          break;
        case 'url':
          pyType = 'AnyUrl';
          break;
        case 'email':
          pyType = 'EmailStr';
          break;
        case 'enum': {
          const literals = (field.enumValues ?? ['development', 'production'])
            .map((v) => `"${escapePythonString(v)}"`)
            .join(', ');
          pyType = `Literal[${literals}]`;
          break;
        }
        case 'string':
        default:
          pyType = 'str';
          if (field.required) fieldArgs.push('min_length=1');
          break;
      }

      if (pyName.toUpperCase() !== field.key) {
        fieldArgs.push(`alias="${escapePythonString(field.key)}"`);
      }

      let defaultExpr = '...';
      if (!field.required) {
        pyType = `Optional[${pyType}]`;
        defaultExpr = 'None';
      } else if (field.defaultValue !== null && !field.isSecret && field.type === 'port') {
        defaultExpr = `${Number(field.defaultValue)}`;
      } else if (field.defaultValue !== null && !field.isSecret && field.type === 'enum') {
        defaultExpr = `"${escapePythonString(field.defaultValue)}"`;
      }

      if (fieldArgs.length > 0) {
        const joinedArgs = defaultExpr === '...' ? fieldArgs.join(', ') : `default=${defaultExpr}, ${fieldArgs.join(', ')}`;
        lines.push(`    ${pyName}: ${pyType} = Field(${joinedArgs})`);
      } else {
        lines.push(`    ${pyName}: ${pyType} = ${defaultExpr}`);
      }
    }
  }

  lines.push(``);
  lines.push(``);
  lines.push(`@lru_cache`);
  lines.push(`def get_settings() -> Settings:`);
  lines.push(`    return Settings()`);
  lines.push(``);
  lines.push(``);
  lines.push(`settings = get_settings()`);

  return lines.join('\n');
}

/**
 * Generate a JSON Schema (Draft 2020-12) document describing the environment.
 */
export function generateJsonSchema(fields: InferredField[]): string {
  const properties: Record<string, Record<string, unknown>> = {};
  const required: string[] = [];

  for (const field of fields) {
    let schema: Record<string, unknown>;
    switch (field.type) {
      case 'port':
        schema = {
          type: 'integer',
          minimum: 1,
          maximum: 65535,
          description: field.description,
        };
        break;
      case 'number':
        schema = {
          type: field.sampleValue.includes('.') ? 'number' : 'integer',
          description: field.description,
        };
        break;
      case 'boolean':
        schema = {
          type: 'boolean',
          description: field.description,
        };
        break;
      case 'url':
        schema = {
          type: 'string',
          format: 'uri',
          description: field.description,
        };
        break;
      case 'email':
        schema = {
          type: 'string',
          format: 'email',
          description: field.description,
        };
        break;
      case 'enum':
        schema = {
          type: 'string',
          enum: field.enumValues ?? ['development', 'production'],
          description: field.description,
        };
        break;
      case 'string':
      default:
        schema = {
          type: 'string',
          ...(field.required ? { minLength: 1 } : {}),
          description: field.description,
        };
        break;
    }

    if (field.isSecret) {
      schema.writeOnly = true;
    }

    properties[field.key] = schema;
    if (field.required) {
      required.push(field.key);
    }
  }

  const document = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Environment Configuration',
    description: 'Generated locally by EnvShield with zero network requests.',
    type: 'object',
    additionalProperties: false,
    required,
    properties,
  };

  return JSON.stringify(document, null, 2);
}
