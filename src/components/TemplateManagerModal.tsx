import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  PlusCircle,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { DocumentTemplate, FieldType, TemplateField } from '../types';

interface TemplateManagerModalProps {
  isOpen: boolean;
  templates: DocumentTemplate[];
  activeTemplateId: string;
  onClose: () => void;
  onSelectTemplate: (id: string) => void;
  onUpdateTemplate: (updated: DocumentTemplate) => void;
  onCreateTemplate: (name: string) => void;
  onRestoreDefaults: () => void;
}

export function TemplateManagerModal({
  isOpen,
  templates,
  activeTemplateId,
  onClose,
  onSelectTemplate,
  onUpdateTemplate,
  onCreateTemplate,
  onRestoreDefaults,
}: TemplateManagerModalProps) {
  const [newTplName, setNewTplName] = useState('');
  const [showNewTplInput, setShowNewTplInput] = useState(false);

  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FieldType>('text');
  const [newFieldInstruction, setNewFieldInstruction] = useState('');

  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editType, setEditType] = useState<FieldType>('text');
  const [editInstruction, setEditInstruction] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedTemplate =
    templates.find((t) => t.id === activeTemplateId) || templates[0];

  const handleMoveField = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= selectedTemplate.fields.length) return;
    const nextFields = [...selectedTemplate.fields];
    const [moved] = nextFields.splice(index, 1);
    nextFields.splice(targetIndex, 0, moved);
    onUpdateTemplate({ ...selectedTemplate, fields: nextFields });
  };

  const handleDeleteField = (fieldId: string) => {
    const nextFields = selectedTemplate.fields.filter((f) => f.id !== fieldId);
    onUpdateTemplate({ ...selectedTemplate, fields: nextFields });
  };

  const startEditingField = (field: TemplateField) => {
    setEditingFieldId(field.id);
    setEditLabel(field.label);
    setEditType(field.type);
    setEditInstruction(field.instruction);
  };

  const saveEditedField = () => {
    if (!editingFieldId || !editLabel.trim()) return;
    const nextFields = selectedTemplate.fields.map((f) =>
      f.id === editingFieldId
        ? {
            ...f,
            label: editLabel.trim(),
            type: editType,
            instruction: editInstruction.trim(),
          }
        : f
    );
    onUpdateTemplate({ ...selectedTemplate, fields: nextFields });
    setEditingFieldId(null);
  };

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel.trim() || !newFieldInstruction.trim()) return;
    const key = newFieldLabel
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    const newField: TemplateField = {
      id: `fld-${Date.now()}`,
      key: key || `campo_${Date.now()}`,
      label: newFieldLabel.trim(),
      type: newFieldType,
      instruction: newFieldInstruction.trim(),
    };

    onUpdateTemplate({
      ...selectedTemplate,
      fields: [...selectedTemplate.fields, newField],
    });
    setNewFieldLabel('');
    setNewFieldType('text');
    setNewFieldInstruction('');
  };

  const handleCreateTemplateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplName.trim()) return;
    onCreateTemplate(newTplName.trim());
    setNewTplName('');
    setShowNewTplInput(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Panel de Control de Plantillas y Campos"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-light-surface-container-lowest rounded-t-2xl sm:rounded-xl border border-light-outline-variant flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-2 bg-light-surface">
          <div>
            <h2 className="font-headline text-[18px] font-bold text-light-on-surface">
              Panel de Control · Plantillas
            </h2>
            <p className="text-[12px] text-light-on-surface-variant">
              Configura campos, tipos e instrucciones para la IA (guardado en localStorage)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="w-10 h-10 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center hover:bg-light-surface-container cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* Selector y acciones */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTemplate.id}
              onChange={(e) => onSelectTemplate(e.target.value)}
              className="flex-1 min-w-[180px] min-h-[44px] px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-headline text-[14px] font-semibold text-light-on-surface"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.fields.length} campos)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowNewTplInput((v) => !v)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-light-secondary text-light-on-secondary shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)] text-[13px] font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    '¿Restaurar las plantillas de fábrica (RIF, Cédula, Cuenta/Contacto y Documento Constitutivo)?'
                  )
                ) {
                  onRestoreDefaults();
                }
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-[13px] font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restaurar</span>
            </button>
          </div>

          {showNewTplInput && (
            <form
              onSubmit={handleCreateTemplateSubmit}
              className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant"
            >
              <input
                type="text"
                required
                value={newTplName}
                onChange={(e) => setNewTplName(e.target.value)}
                placeholder="Nombre de la nueva plantilla (ej. Nota de Entrega)"
                className="flex-1 min-h-[44px] px-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[14px]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-lg bg-light-primary text-light-on-primary font-semibold text-[13px] cursor-pointer"
              >
                Crear Plantilla
              </button>
            </form>
          )}

          {/* Lista de campos */}
          <div className="flex flex-col gap-2">
            {selectedTemplate.fields.map((field, index) => {
              const isEditing = editingFieldId === field.id;
              return (
                <div
                  key={field.id}
                  className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3 flex flex-col gap-2"
                >
                  {isEditing ? (
                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          className="min-h-[40px] px-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[13px]"
                        />
                        <select
                          value={editType}
                          onChange={(e) =>
                            setEditType(e.target.value as FieldType)
                          }
                          className="min-h-[40px] px-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[13px]"
                        >
                          <option value="text">Texto</option>
                          <option value="number">Número</option>
                          <option value="date">Fecha</option>
                          <option value="currency">Moneda</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={editInstruction}
                        onChange={(e) => setEditInstruction(e.target.value)}
                        className="min-h-[40px] px-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[13px]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingFieldId(null)}
                          className="px-3 py-1.5 rounded-lg border border-light-outline-variant text-[12px] font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={saveEditedField}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-success text-on-success text-[12px] font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Guardar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-headline text-[14px] font-semibold text-light-on-surface">
                            {field.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-[10px] font-semibold uppercase text-light-on-surface-variant">
                            {field.type}
                          </span>
                        </div>
                        <p className="text-[12px] text-light-on-surface-variant mt-0.5">
                          {field.instruction}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveField(index, -1)}
                          disabled={index === 0}
                          aria-label="Subir campo"
                          className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveField(index, 1)}
                          disabled={index === selectedTemplate.fields.length - 1}
                          aria-label="Bajar campo"
                          className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditingField(field)}
                          aria-label="Editar campo"
                          className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center text-light-secondary cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteField(field.id)}
                          aria-label="Eliminar campo"
                          className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center text-light-error cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Formulario para agregar nuevo campo */}
          <form
            onSubmit={handleAddField}
            className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-3 flex flex-col gap-2.5"
          >
            <h3 className="font-headline text-[14px] font-semibold text-light-on-surface">
              Agregar nuevo campo
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="Nombre (ej. Parroquia)"
                className="min-h-[44px] px-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[14px]"
              />
              <select
                value={newFieldType}
                onChange={(e) => setNewFieldType(e.target.value as FieldType)}
                className="min-h-[44px] px-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[14px]"
              >
                <option value="text">Texto</option>
                <option value="number">Número</option>
                <option value="date">Fecha</option>
                <option value="currency">Moneda (Bs. / USD)</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={newFieldInstruction}
              onChange={(e) => setNewFieldInstruction(e.target.value)}
              placeholder="Instrucción para la IA (ej. Deduce la parroquia de Venezuela basándote en la dirección)"
              className="min-h-[44px] px-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[14px]"
            />
            <button
              type="submit"
              className="self-start inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-light-primary text-light-on-primary shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)] font-headline text-[13px] font-semibold cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Agregar Campo</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
