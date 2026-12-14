"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

/** Confirmation before destructive/irreversible operations; optionally collects a mandatory reason. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = true,
  reasonLabel,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  reasonLabel?: string;
  pending?: boolean;
  onConfirm: (reason: string) => void;
}) {
  const t = useTranslations("common");
  const [reason, setReason] = useState("");
  const needsReason = !!reasonLabel;
  const disabled = pending || (needsReason && reason.trim().length === 0);

  return (
    <AlertDialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setReason(""); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {needsReason && (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-reason">{reasonLabel}</Label>
            <Textarea id="confirm-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={disabled}
            onClick={() => onConfirm(reason)}
          >
            {pending ? t("saving") : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
