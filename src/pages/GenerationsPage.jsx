import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { getGenerations, saveGenerations } from '../utils/firebaseServices';
import { useAuth } from '../auth/useAuth';

const createEmptyPerson = () => ({ id: crypto.randomUUID(), name: '', phone: '' });

const GenerationsPage = () => {
  const { isAdmin } = useAuth();
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getGenerations().then((items) => {
      if (active) {
        setPeople(items.length ? items : [createEmptyPerson()]);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updatePerson = (id, field, value) => {
    if (!isAdmin) return;
    setPeople((current) => current.map((person) => person.id === id ? { ...person, [field]: value } : person));
  };

  const addPerson = () => {
    if (!isAdmin) return;
    setPeople((current) => [...current, createEmptyPerson()]);
  };

  const removePerson = (id) => {
    if (!isAdmin) return;
    setPeople((current) => current.length > 1 ? current.filter((person) => person.id !== id) : [createEmptyPerson()]);
  };

  const handleSave = async () => {
    if (!isAdmin) return;
    setSaving(true);
    await saveGenerations(people);
    setSaving(false);
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Cargando generaciones...</div>;
  }

  return (
    <div className="p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Generaciones</h2>
          <p className="mt-1 text-sm text-slate-500">Lista de personas con nombre y telefono.</p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <button onClick={addPerson} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <Plus className="h-4 w-4" />
              Agregar
            </button>
            <button onClick={handleSave} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        )}
      </div>

      {!isAdmin && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          Inicia sesion como administrador para agregar o modificar personas.
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-bold uppercase text-slate-500">Nombre</th>
              <th className="px-4 py-3 text-left text-xs font-bold uppercase text-slate-500">Telefono</th>
              {isAdmin && <th className="w-16 px-4 py-3 text-center text-xs font-bold uppercase text-slate-500">Quitar</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {people.map((person) => (
              <tr key={person.id}>
                <td className="px-4 py-3">
                  <input
                    value={person.name}
                    onChange={(event) => updatePerson(person.id, 'name', event.target.value)}
                    readOnly={!isAdmin}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none read-only:border-transparent read-only:bg-transparent focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    placeholder="Nombre"
                  />
                </td>
                <td className="px-4 py-3">
                  <input
                    value={person.phone}
                    onChange={(event) => updatePerson(person.id, 'phone', event.target.value)}
                    readOnly={!isAdmin}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none read-only:border-transparent read-only:bg-transparent focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    placeholder="Telefono"
                  />
                </td>
                {isAdmin && (
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => removePerson(person.id)} className="rounded-full p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Eliminar">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default GenerationsPage;
