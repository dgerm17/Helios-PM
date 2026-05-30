"use client";

import type { Vendor } from "@helios/pm-ui";
import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import {
  CATEGORY_LABEL,
  STATUS_LABEL,
  VendorDialog,
} from "../components/VendorDialog";
import { ViewHeader } from "../components/ViewHeader";
import { usePmStore } from "../lib/pmStore";

const STATUS_TONE: Record<Vendor["status"], string> = {
  preferred: "border-asu-gold/50 text-asu-gold",
  active: "border-emerald-400/40 text-emerald-300",
  inactive: "border-helios-line text-helios-dim",
};

export function VendorsViewClient() {
  const vendors = usePmStore((s) => s.vendors);
  const projectId = usePmStore((s) => s.projectId);
  const addVendor = usePmStore((s) => s.addVendor);
  const updateVendor = usePmStore((s) => s.updateVendor);
  const deleteVendor = usePmStore((s) => s.deleteVendor);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);

  function openNew() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(v: Vendor) {
    setEditing(v);
    setDialogOpen(true);
  }

  function handleDelete(v: Vendor) {
    if (window.confirm(`Remove ${v.name} from the vendor library?`)) {
      deleteVendor(v.id);
    }
  }

  return (
    <>
      <ViewHeader
        title="Vendors"
        description={`${vendors.length} vendors in the manufacturing library`}
        actions={
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded bg-asu-maroon px-3 py-1.5 text-sm font-medium text-white hover:bg-asu-maroon/90"
          >
            <IconPlus size={16} strokeWidth={1.5} />
            New vendor
          </button>
        }
      />

      <div className="px-6 py-6">
        <div className="overflow-x-auto rounded-md border border-helios-line bg-helios-panel">
          <table className="w-full text-left text-sm text-helios-text">
            <thead className="border-b border-helios-line text-helios-dim">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Category</th>
                <th className="px-3 py-2 font-medium">Processes</th>
                <th className="px-3 py-2 font-medium">Machining</th>
                <th className="px-3 py-2 text-right font-medium">Lead time</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Contact</th>
                <th className="px-3 py-2 text-right font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-helios-line">
              {vendors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-helios-dim">
                    No vendors yet. Add your first vendor to start the library.
                  </td>
                </tr>
              ) : (
                vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-helios-base/40">
                    <td className="px-3 py-2 font-normal text-helios-text">
                      {v.name}
                      {v.location ? (
                        <span className="block text-xs text-helios-dim">{v.location}</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-helios-dim">
                      {CATEGORY_LABEL[v.category]}
                    </td>
                    <td className="px-3 py-2">
                      {v.processes.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {v.processes.map((p) => (
                            <span
                              key={p}
                              className="rounded border border-helios-line bg-helios-base px-1.5 py-0 text-xs text-helios-dim"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-helios-dim">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-helios-dim">
                      {v.machining ? (
                        <span>
                          {v.machining.types.join(", ") || "—"}
                          {v.machining.axis_count != null
                            ? ` · ${v.machining.axis_count}-axis`
                            : ""}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-helios-dim">
                      {v.lead_time_days != null ? `${v.lead_time_days}d` : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={
                          "inline-flex items-center rounded border px-1.5 py-0 text-xs font-medium " +
                          STATUS_TONE[v.status]
                        }
                      >
                        {STATUS_LABEL[v.status]}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-helios-dim">
                      {v.email ? <span className="block">{v.email}</span> : null}
                      {v.phone ? <span className="block">{v.phone}</span> : null}
                      {!v.email && !v.phone ? <span>—</span> : null}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(v)}
                          className="rounded p-1 text-helios-dim hover:bg-helios-base hover:text-helios-text"
                          aria-label={`Edit ${v.name}`}
                        >
                          <IconPencil size={15} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(v)}
                          className="rounded p-1 text-helios-dim hover:bg-helios-base hover:text-red-400"
                          aria-label={`Remove ${v.name}`}
                        >
                          <IconTrash size={15} strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <VendorDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={(vendor) => {
          if (editing) {
            updateVendor(editing.id, vendor);
          } else {
            addVendor(vendor);
          }
        }}
        projectId={projectId}
        vendor={editing}
      />
    </>
  );
}
