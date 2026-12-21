-- Bootstrap idempotente da Conta Matriz e SuperAdmin ANAVEL (zero seeds de catálogo)
-- Execute no banco isolado anavel_production:
-- psql -U infosinistros_user -h localhost -d anavel_production -f server/scripts/create-superadmin.sql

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
  'ANAVEL - Associacao Nacional dos Revendedores de Veiculos',
  'ANAVEL Matriz',
  'wmbrito2@gmail.com',
  'Curitiba',
  'PR',
  'POST_PAID',
  0,
  999999,
  10,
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
  'SuperAdmin ANAVEL',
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
  password = EXCLUDED.password,
  role = 'SUPER_ADMIN',
  "isSuperAdmin" = true,
  "isActive" = true,
  "updatedAt" = NOW();

COMMIT;
