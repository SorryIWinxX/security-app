import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useWrite } from '@/hooks/use-write';
import type { AdminCompany, AdminOpening } from '@/models/admin';
import {
  type AdminLists,
  createCompany,
  getCompany,
  getList,
  giveAccess,
  setActive,
  setAnyOpeningStatus,
  updateCompany,
} from '@/services/admin';
import type { CompanyValues, NewCompanyValues } from '@/validations/company';

export function useAdminList<Name extends keyof AdminLists>(name: Name, query: string) {
  return useQuery({
    queryKey: ['admin', name, 'list', query],
    queryFn: () => getList(name, query),
    placeholderData: keepPreviousData,
  });
}

export function useCompany(id: string) {
  return useQuery({ queryKey: ['admin', 'companies', 'one', id], queryFn: () => getCompany(id) });
}

export function useCreateCompany() {
  return useWrite(
    (values: NewCompanyValues) => createCompany(values),
    ({ name }) => `Creaste la empresa ${name}.`,
  );
}

export function useUpdateCompany(id: string) {
  return useWrite(
    (values: CompanyValues) => updateCompany(id, values),
    ({ name }) => `Guardaste los datos de ${name}.`,
  );
}

export function useGiveAccess(id: string) {
  return useWrite(
    (email: string) => giveAccess(id, email),
    (email) => `${email} tiene una nueva contraseña temporal.`,
  );
}

export function useToggleActive(list: 'companies' | 'applicants') {
  return useWrite(
    (item: Pick<AdminCompany, 'id' | 'name' | 'active'>) => setActive(list, item.id, !item.active),
    ({ name, active }) => (active ? `Suspendiste a ${name}.` : `Activaste a ${name}.`),
  );
}

export function useToggleAnyOpening() {
  return useWrite(
    ({ id, status }: AdminOpening) => setAnyOpeningStatus(id, status === 'open' ? 'closed' : 'open'),
    ({ title, status }) => (status === 'open' ? `Cerraste ${title}.` : `Reabriste ${title}.`),
  );
}
