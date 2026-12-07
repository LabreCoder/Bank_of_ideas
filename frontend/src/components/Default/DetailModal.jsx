import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import ConfirmDialog from "./ConfirmDialog";
import { Card } from "../ui";

const SIZE_CLASSES = {
  md: "max-w-lg", // ~32rem — simple forms (e.g. create idea)
  lg: "max-w-2xl", // ~42rem — detail with a few sections
  xl: "max-w-4xl", // ~56rem — dense detail (e.g. idea + planning + checklist)
};

// Base modal (D03):
// - role="dialog" + aria-modal; title via `labelledBy` (id of a heading
//   inside the modal) or `ariaLabel`;
// - Esc and clicking outside close it;
// - focus goes to the first field on open, stays trapped in the modal and returns to
//   the originating element on close;
// - `dirty`: with unsaved changes, closing asks for confirmation first.
export default function DetailModal({
  children,
  onClose,
  size = "lg",
  labelledBy,
  ariaLabel,
  dirty = false,
  dirtyMessage,
}) {
  const { t } = useTranslation();
  const panelRef = useRef(null);
  const { trapTab } = useDialogFocus(panelRef);
  const [confirmingClose, setConfirmingClose] = useState(false);

  const requestClose = () => {
    if (dirty) setConfirmingClose(true);
    else onClose();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      requestClose();
      return;
    }
    trapTab(event);
  };

  return (
    // Centering is 100% Flexbox here — no child should get its own
    // position:fixed/left/right, or it will compete with this again.
    <div
      className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4"
      // onMouseDown + target = backdrop: dragging a text selection from inside
      // to outside the modal doesn't close it.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <Card
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : ariaLabel}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        padding={8}
        className={`w-full ${SIZE_CLASSES[size] || SIZE_CLASSES.lg} max-h-[90vh] overflow-y-auto focus:outline-none`}
      >
        {children}
      </Card>

      <ConfirmDialog
        open={confirmingClose}
        title={t("layout.detailModal.discardTitle")}
        message={dirtyMessage ?? t("layout.detailModal.dirtyMessage")}
        confirmLabel={t("layout.detailModal.discard")}
        cancelLabel={t("layout.detailModal.keepEditing")}
        onConfirm={() => {
          setConfirmingClose(false);
          onClose();
        }}
        onCancel={() => setConfirmingClose(false)}
      />
    </div>
  );
}
