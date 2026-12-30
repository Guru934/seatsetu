"use client";

import React from "react";
import { Modal } from "@/components/Modal";
import { useLanguage } from "@/components/LanguageProvider";
import { StudentImportPanel } from "@/components/demo/StudentImportPanel";
import { LibrarySettings, Student } from "@/lib/types";

interface StudentImportModalProps {
  open: boolean;
  onClose: () => void;
  settings: LibrarySettings;
  existingStudents: Student[];
  isDemo?: boolean;
  onImport: (students: Student[]) => Promise<void> | void;
}

export function StudentImportModal({
  open,
  onClose,
  settings,
  existingStudents,
  isDemo = false,
  onImport,
}: StudentImportModalProps) {
  const { lang } = useLanguage();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        lang === "hinglish"
          ? "Purane students import karein"
          : "Bulk Import Existing Students"
      }
      subtitle={
        lang === "hinglish"
          ? "CSV upload karein ya Excel se copy-paste karein. Sirf sahi rows import hongi."
          : "Upload a CSV or paste rows from Excel. Only valid rows are imported."
      }
      maxWidthClass="max-w-2xl"
    >
      <StudentImportPanel
        settings={settings}
        existingStudents={existingStudents}
        isDemo={isDemo}
        onImport={async (students) => {
          await onImport(students);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}
