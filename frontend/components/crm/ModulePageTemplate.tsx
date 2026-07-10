"use client";

import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

type Column = {
  key: string;
  label: string;
};

export function ModulePageTemplate({
  title,
  columns,
}: {
  title: string;
  columns: Column[];
}) {
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Placeholder dataset; real data will be fetched from the backend.
  const rows = React.useMemo(() => {
    const record: Record<string, string> = Object.fromEntries(
      columns.map((c) => [c.key, `${c.label} value`])
    );
    return [record];
  }, [columns]);

  const filteredRows = rows.filter((r) => {
    if (!query.trim()) return true;
    return Object.values(r).some((v) => v.toLowerCase().includes(query.toLowerCase()));
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>{title}</CardTitle>
            <p className="text-sm text-muted-foreground">
              Enterprise SaaS module skeleton (search, filters, table, modals placeholders).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Tenant-filtered</Badge>
            <Button onClick={() => setLoading((v) => !v)}>Create</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}...`}
              className="sm:max-w-sm"
            />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setError(null)}>
                Filters
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  setTimeout(() => setLoading(false), 600);
                }}
              >
                Refresh
              </Button>
            </div>
          </div>

          {error ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-56 w-full" />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    {columns.map((c) => (
                      <TableHead key={c.key}>{c.label}</TableHead>
                    ))}
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.length ? (
                    filteredRows.map((r, idx) => (
                      <TableRow key={idx}>
                        {columns.map((c) => (
                          <TableCell key={c.key}>{r[c.key]}</TableCell>
                        ))}
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button size="sm" variant="secondary">
                              Edit
                            </Button>
                            <Button size="sm" variant="outline">
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={columns.length + 1}>
                        <div className="py-8 text-center text-sm text-muted-foreground">
                          No results. Create your first record for this tenant.
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>

              <div className="flex items-center justify-between pt-2 text-sm text-muted-foreground">
                <span>Pagination placeholder</span>
                <span>Sorted by CreatedAt (desc)</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="p-6 space-y-2">
            <CardTitle className="text-base">Create Modal</CardTitle>
            <p className="text-sm text-muted-foreground">
              Placeholder for React Hook Form + Zod validated form.
            </p>
            <Button variant="outline" onClick={() => setError(null)}>
              Open create modal
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 space-y-2">
            <CardTitle className="text-base">Edit / Delete Confirmation</CardTitle>
            <p className="text-sm text-muted-foreground">
              Placeholder for edit dialog + delete confirmation.
            </p>
            <Button variant="outline" onClick={() => setError(null)}>
              Open edit modal
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
