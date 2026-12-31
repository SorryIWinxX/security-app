import { Pagination, Stack, TextField, Typography } from '@mui/material';
import React from 'react';
import { useSearchParams } from 'react-router';
import { Page, Pending } from '@/components/ui/page';
import { Rows } from '@/components/ui/row';
import { useAdminList } from '@/hooks/use-admin';
import type { AdminLists } from '@/services/admin';

interface Properties<Name extends keyof AdminLists> {
  readonly name: Name;
  readonly title: string;
  readonly searchLabel: string;
  readonly action?: React.ReactNode;
  readonly row: (item: AdminLists[Name]) => React.ReactNode;
}

/** A list of the admin, with its search and page in the URL. */
export function ListPage<Name extends keyof AdminLists>({ name, title, searchLabel, action, row }: Properties<Name>) {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);
  const deferred = React.useDeferredValue(search.trim());
  const query = useAdminList(name, new URLSearchParams({ search: deferred, page: String(page) }).toString());
  const { data } = query;
  const pages = data === undefined ? 0 : Math.ceil(data.total / data.pageSize);

  return (
    <Page title={title} action={action}>
      <Stack spacing={3}>
        <TextField
          type="search"
          label={searchLabel}
          value={search}
          slotProps={{ htmlInput: { maxLength: 100 } }}
          onChange={({ target }) => {
            setParams(target.value === '' ? {} : { search: target.value }, { replace: true });
          }}
        />
        <Pending query={query} />
        {data?.items.length === 0 && <Typography color="textSecondary">No hay resultados.</Typography>}
        <Rows label={title}>{data?.items.map(row)}</Rows>
        {pages > 1 && (
          <Pagination
            count={pages}
            page={page}
            onChange={(_event, next) => {
              setParams({ ...(search === '' ? {} : { search }), page: String(next) });
            }}
          />
        )}
      </Stack>
    </Page>
  );
}
