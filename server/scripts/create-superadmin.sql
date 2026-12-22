-- Bootstrap idempotente da Conta Matriz e SuperAdmin ANAVEL (zero seeds de catálogo)
-- Execute no banco isolado anavel_production:
-- sudo -u postgres psql -d anavel_production -f /opt/anavel/server/scripts/create-superadmin.sql

BEGIN;

INSERT INTO companies (
  id,
  "cnpjCpf",
  "razaoSocial",
  "nomeFantasia",
  email,
  cidade,
  estado,
  "accountType",
  "creditsBalance",
  "creditLimit",
  "billingDueDate",
  "isUnlimited",
  "rateLimitPerMinute",
  "monthlyRequestLimit",
  "allowOveruse",
  "alertThresholdPct",
  "isActive",
  "allowedProducts",
  "createdAt",
  "updatedAt"
) VALUES (
  '00000000-0000-4000-8000-000000000001',
  '64267984000154',
  'ANAVEL - Associação Nacional dos Revendedores de Veículos',
  'ANAVEL',
  'wmbrito2@gmail.com',
  'Curitiba',
  'PR',
  NULL,
  0,
  999999,
  NULL,
  true,
  600,
  0,
  true,
  80,
  true,
  ARRAY['ALL']::text[],
  NOW(),
  NOW()
)
ON CONFLICT ("cnpjCpf") DO UPDATE SET
  "razaoSocial" = EXCLUDED."razaoSocial",
  "nomeFantasia" = EXCLUDED."nomeFantasia",
  "accountType" = NULL,
  "billingDueDate" = NULL,
  "isUnlimited" = true,
  "isActive" = true,
  "updatedAt" = NOW();

INSERT INTO users (
  id,
  "companyId",
  name,
  email,
  password,
  role,
  "isSuperAdmin",
  "isActive",
  "createdAt",
  "updatedAt"
)
SELECT
  '00000000-0000-4000-8000-000000000002',
  c.id,
  'Wellington',
  'wmbrito2@gmail.com',
  '$2a$10$s6Tc2mz6IeUVcq1spqZhbup5Z6olcV1NUkc3UgYNhFBCUsPkwsODi',
  'SUPER_ADMIN',
  true,
  true,
  NOW(),
  NOW()
FROM companies c
WHERE c."cnpjCpf" = '64267984000154'
ON CONFLICT (email) DO UPDATE SET
  name = EXCLUDED.name,
  password = EXCLUDED.password,
  role = 'SUPER_ADMIN',
  "isSuperAdmin" = true,
  "isActive" = true,
  "updatedAt" = NOW();

COMMIT;
