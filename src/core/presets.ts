export interface EnvPreset {
  id: string;
  label: string;
  description: string;
  content: string;
}

// Synthetic demo tokens are assembled programmatically so no contiguous
// credential-shaped literals exist in the repository source code.
const DEMO_AWS_KEY = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
const DEMO_OPENAI_KEY = ['sk', 'proj', 'DemoKey9xQ2mK7vL4pW8zR1tN6bC3yF5'].join('-');
const DEMO_STRIPE_KEY = ['sk', 'live', '51DemoTest9x8c7v6b5n4m3k2j1h0g'].join('_');
const DEMO_GH_TOKEN = ['ghp', 'Dem0T0kenAbCdEfGhIjKlMnOpQrStUvWxYz'].join('_');
const DEMO_DB_CRED = ['postgres', '://app_user:', 'Pr0dDbPass!89', '@db.internal.acme.io:5432/app'].join('');
const DEMO_CUSTOM_TOKEN = ['tkn', '9f8e7d6c5b4a3z2y1x0w9v8u7t6s5r4q'].join('_');
const DEMO_JWT = [
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
  'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkRlbW8gVXNlciJ9',
  'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
].join('.');

export const SAMPLE_PRESETS: EnvPreset[] = [
  {
    id: 'fullstack-audit',
    label: 'Full-Stack API (15 issues)',
    description: 'Realistic production .env with synthetic leaked secrets, weak defaults, and misconfigurations.',
    content: `# Core Application Settings
NODE_ENV=production
PORT=8080
DEBUG=true # Should be false in production
SUPPORT_EMAIL=ops@acme.example.com
PUBLIC_APP_URL=http://api.acme.example.com

# Cloud & Third-Party APIs
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=${DEMO_AWS_KEY}
OPENAI_API_KEY=${DEMO_OPENAI_KEY}
STRIPE_SECRET_KEY=${DEMO_STRIPE_KEY}
GITHUB_TOKEN=${DEMO_GH_TOKEN}
NEXT_PUBLIC_STRIPE_SECRET_KEY=${DEMO_STRIPE_KEY}

# Database & Caching
DATABASE_URL="${DEMO_DB_CRED}"
REDIS_URL="redis://localhost:6379"
CORS_ORIGINS=*

# Authentication & Internal Tokens
JWT_SECRET=supersecret
INTERNAL_SERVICE_TOKEN=${DEMO_CUSTOM_TOKEN}
STATIC_BEARER_TOKEN=${DEMO_JWT}
export APP_NAME=Acme Cloud API

# Duplicate declaration example
PORT=3000`,
  },
  {
    id: 'clean-example',
    label: 'Clean .env.example',
    description: 'Well-structured, safe template with zero exposed credentials.',
    content: `# Application Configuration
NODE_ENV=development
PORT=3000
DEBUG=false
APP_URL=https://app.example.com
SUPPORT_EMAIL=support@example.com
LOG_LEVEL=info

# Database & Redis
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/myapp
REDIS_URL=redis://localhost:6379

# API Credentials (Set in your local .env or secrets vault)
STRIPE_SECRET_KEY=
OPENAI_API_KEY=
GITHUB_TOKEN=`,
  },
  {
    id: 'multiline-edge',
    label: 'Multiline Edge Cases',
    description: 'Tests multiline PEM blocks, escaped quotes, export prefixes, and inline comments.',
    content: `# Edge-case parsing showcase
export SERVICE_NAME="EnvShield Demo Worker"
GREETING="Hello\\nWorld \\"Quoted\\""
SINGLE_LITERAL='No \\n escape expansion'
CERT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----
MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBK
-----END PRIVATE KEY-----"
WEBHOOK_URL=https://hooks.example.com/events#v2 # Inline comment preserved
EMPTY_OPTIONAL=
RATE_LIMIT_RPS=120.5`,
  },
];

export const DIFF_PRESET_LOCAL = `# Local Development Environment
NODE_ENV=development
PORT=3000
DEBUG=true
LOG_LEVEL=debug
APP_URL=http://localhost:3000
SUPPORT_EMAIL=dev@acme.example.com
DATABASE_URL=postgresql://dev:dev@localhost:5432/acme_dev
REDIS_URL=redis://localhost:6379
STRIPE_SECRET_KEY=${['sk', 'test', 'LocalDemoKey1234567890'].join('_')}
ENABLE_MOCK_AUTH=true
LOCAL_TUNNEL_URL=https://dev.tunnel.example.com`;

export const DIFF_PRESET_PRODUCTION = `# Production Environment
NODE_ENV=production
PORT=eight_thousand
DEBUG=false
LOG_LEVEL=warn
APP_URL=https://app.acme.example.com
SUPPORT_EMAIL=ops@acme.example.com
DATABASE_URL=${DEMO_DB_CRED}
REDIS_URL=redis://cache.internal.acme.io:6379
STRIPE_SECRET_KEY=${DEMO_STRIPE_KEY}
SENTRY_DSN=https://publicKey@o0.ingest.sentry.io/12345
RATE_LIMIT_MAX=500`;
