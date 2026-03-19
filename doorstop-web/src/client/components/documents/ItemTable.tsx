import React, { useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  SortingState,
} from '@tanstack/react-table';
import { ChevronUp, ChevronDown, ChevronsUpDown, Edit2, Link, Eye, Trash2, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { useDocumentStore } from '../../stores/documentStore';
import { Badge } from '../common/Badge';
import type { Item } from '../../api/client';

const columnHelper = createColumnHelper<Item>();

interface ItemTableProps {
  onSelectItem: (uid: string) => void;
}

function ReviewIcon({ item }: { item: Item }) {
  if (item.reviewed) {
    const hasSuspect = item.links.some((l) => !l.stamp);
    if (hasSuspect) return <AlertCircle size={14} className="text-accent-amber" title="Suspect links" />;
    return <CheckCircle size={14} className="text-accent-teal" title="Reviewed" />;
  }
  return <Clock size={14} className="text-accent-amber" title="Unreviewed" />;
}

function LevelCell({ level, header }: { level: string; header: string }) {
  const depth = level.split('.').length - 1;
  return (
    <div className="flex items-center gap-1" style={{ paddingLeft: `${depth * 12}px` }}>
      <span className="font-mono text-xs text-text-secondary">{level}</span>
    </div>
  );
}

export function ItemTable({ onSelectItem }: ItemTableProps) {
  const { items, isLoading, deleteItem, reviewItem } = useDocumentStore();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');

  const columns = [
    columnHelper.accessor('uid', {
      header: 'UID',
      cell: (info) => {
        const item = info.row.original;
        return (
          <button
            onClick={() => onSelectItem(info.getValue())}
            className={`font-mono text-sm font-medium text-accent-blue hover:underline ${
              !item.active ? 'line-through opacity-50' : ''
            }`}
          >
            {info.getValue()}
            {item.derived && (
              <span className="ml-1 text-xs text-accent-purple">[D]</span>
            )}
          </button>
        );
      },
    }),
    columnHelper.accessor('level', {
      header: 'Level',
      cell: (info) => <LevelCell level={info.getValue()} header={info.row.original.header} />,
    }),
    columnHelper.accessor('header', {
      header: 'Header',
      cell: (info) => {
        const item = info.row.original;
        const isHeading = item.level.endsWith('.0') && !item.normative;
        return (
          <span className={isHeading ? 'font-semibold text-text-primary' : 'text-text-primary'}>
            {info.getValue()}
          </span>
        );
      },
    }),
    columnHelper.accessor('text', {
      header: 'Text',
      cell: (info) => (
        <span className="text-text-secondary text-xs truncate max-w-xs block" title={info.getValue()}>
          {info.getValue()?.slice(0, 120)}
          {info.getValue()?.length > 120 ? '...' : ''}
        </span>
      ),
    }),
    columnHelper.accessor((row) => String(row.extended?.status || ''), {
      id: 'status',
      header: 'Status',
      cell: (info) => info.getValue() ? <Badge label={info.getValue()} /> : null,
    }),
    columnHelper.accessor((row) => String(row.extended?.priority || ''), {
      id: 'priority',
      header: 'Priority',
      cell: (info) => info.getValue() ? <Badge label={info.getValue()} /> : null,
    }),
    columnHelper.accessor('links', {
      header: 'Links ↑',
      cell: (info) => (
        <span className={`text-sm font-mono ${info.getValue().length === 0 ? 'text-accent-red' : 'text-text-secondary'}`}>
          {info.getValue().length}
        </span>
      ),
    }),
    columnHelper.accessor('reviewed', {
      header: 'Reviewed',
      cell: (info) => <ReviewIcon item={info.row.original} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: (info) => {
        const item = info.row.original;
        return (
          <div className="flex items-center gap-1">
            <button
              onClick={() => onSelectItem(item.uid)}
              className="p-1 rounded text-text-secondary hover:text-accent-blue hover:bg-bg-hover transition-colors"
              title="Edit"
            >
              <Edit2 size={12} />
            </button>
            <button
              onClick={() => reviewItem(item.uid)}
              className="p-1 rounded text-text-secondary hover:text-accent-teal hover:bg-bg-hover transition-colors"
              title="Review"
            >
              <CheckCircle size={12} />
            </button>
            <button
              onClick={() => {
                if (confirm(`Delete ${item.uid}?`)) deleteItem(item.uid);
              }}
              className="p-1 rounded text-text-secondary hover:text-accent-red hover:bg-bg-hover transition-colors"
              title="Delete"
            >
              <Trash2 size={12} />
            </button>
          </div>
        );
      },
    }),
  ];

  const table = useReactTable({
    data: items,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48 text-text-secondary">
        Loading items...
      </div>
    );
  }

  function SortIcon({ column }: { column: { getIsSorted: () => 'asc' | 'desc' | false } }) {
    const sorted = column.getIsSorted();
    if (sorted === 'asc') return <ChevronUp size={12} />;
    if (sorted === 'desc') return <ChevronDown size={12} />;
    return <ChevronsUpDown size={12} className="opacity-40" />;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Table filter */}
      <div className="p-2 border-b border-border">
        <input
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          placeholder="Filter items in this document..."
          className="w-full max-w-sm px-3 py-1.5 text-sm bg-bg-primary border border-border rounded text-text-primary placeholder-text-secondary focus:outline-none focus:border-accent-blue"
        />
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-bg-tertiary">
              {table.getHeaderGroups().map((hg) =>
                hg.headers.map((header) => (
                  <th
                    key={header.id}
                    className="text-left px-3 py-2 text-xs font-semibold text-text-secondary border-b border-border whitespace-nowrap"
                  >
                    {header.column.getCanSort() ? (
                      <button
                        onClick={header.column.getToggleSortingHandler()}
                        className="flex items-center gap-1 hover:text-text-primary transition-colors"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <SortIcon column={header.column} />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                ))
              )}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, i) => {
              const item = row.original;
              const isHeading = item.level.endsWith('.0') && !item.normative;
              const hasSuspect = item.links.some((l) => !l.stamp);
              const rowClass = [
                i % 2 === 0 ? 'bg-bg-primary' : 'bg-bg-tertiary/30',
                !item.active ? 'opacity-60' : '',
                isHeading ? 'bg-bg-tertiary font-semibold' : '',
                hasSuspect ? 'border-l-2 border-accent-red' : '',
                !item.reviewed && !isHeading ? 'border-l-2 border-accent-amber' : '',
              ].filter(Boolean).join(' ');

              return (
                <tr key={row.id} className={`${rowClass} hover:bg-bg-hover transition-colors`}>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2 border-b border-border/30 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
            {table.getRowModel().rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="text-center py-12 text-text-secondary">
                  No items found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-border text-xs text-text-secondary bg-bg-secondary">
        {table.getFilteredRowModel().rows.length} of {items.length} items
      </div>
    </div>
  );
}
