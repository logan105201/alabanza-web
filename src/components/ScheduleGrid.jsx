import React, { useEffect, useState } from 'react';
import { getCachedMonthSchedule, getMonthSchedule, getSundaysInMonth, saveAttendance, saveSchedule } from '../utils/firebaseServices';
import { supabase } from '../utils/supabaseClient';
import { useAuth } from '../auth/useAuth';

const SCHEDULE_ROLES = [
  { id: 'talkBack', label: 'TALK BACK' },
  { id: 'piano1', label: 'Piano 1' },
  { id: 'piano2', label: 'Piano 2' },
  { id: 'guitarraAcustica', label: 'Guitarra Acustica' },
  { id: 'guitarraElectrica', label: 'Guitarra Electrica' },
  { id: 'bajo', label: 'Bajo' },
  { id: 'bateria', label: 'Bateria' }
];

const SCHEDULE_EVENTS = [
  { id: 'ofrenda', label: 'OFRENDA' },
  { id: 'llamadoNuevos', label: 'LLAMADO NUEVOS' },
  { id: 'cenaSenor', label: 'CENA DEL SENOR' }
];

const getSafeSnackUrl = (url) => {
  if (!url) return '';
  const cleanUrl = url.trim();
  if (cleanUrl.includes('/edit')) {
    return `${cleanUrl.split('/edit')[0]}/viewform?embedded=true`;
  }
  if (!cleanUrl.includes('viewform') && !cleanUrl.includes('embedded=true')) {
    return cleanUrl + (cleanUrl.includes('?') ? '&' : '?') + 'embedded=true';
  }
  return cleanUrl;
};

const ScheduleGrid = ({ location, monthName, monthId }) => {
  const { isAdmin, supabaseStorageReady } = useAuth();
  const [data, setData] = useState(() => getCachedMonthSchedule(location, monthId) || {});
  const [loading, setLoading] = useState(() => !getCachedMonthSchedule(location, monthId));
  const [editingCell, setEditingCell] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingOutfit, setIsUploadingOutfit] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [isSnackModalOpen, setIsSnackModalOpen] = useState(false);
  const [currentMusicianForSnack, setCurrentMusicianForSnack] = useState('');

  const sundays = getSundaysInMonth(monthId);

  useEffect(() => {
    let isMounted = true;
    const cachedData = getCachedMonthSchedule(location, monthId);

    if (cachedData) {
      setData(cachedData);
      setLoading(false);
    } else {
      setData({});
      setLoading(true);
    }

    const fetchData = async () => {
      const scheduleData = await getMonthSchedule(location, monthId, { forceRefresh: Boolean(cachedData) });
      if (isMounted) {
        setData(scheduleData || {});
        setLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [location, monthId]);

  const getCellValue = (dateStr, section, id) => data?.[dateStr]?.[section]?.[id] || '';

  const updateLocalCell = (dateStr, section, id, value) => {
    setData((current) => ({
      ...current,
      [dateStr]: {
        ...(current[dateStr] || {}),
        [section]: {
          ...(current[dateStr]?.[section] || {}),
          [id]: value
        }
      }
    }));
  };

  const handleCellDblClick = (dateStr, section, id, currentValue) => {
    if (!isAdmin) return;
    setEditingCell({ dateStr, section, id });
    setEditValue(currentValue || '');
  };

  const handleSave = async (dateStr, section, id) => {
    if (!isAdmin || !editingCell) return;
    updateLocalCell(dateStr, section, id, editValue);
    setEditingCell(null);
    await saveSchedule(location, monthId, dateStr, `${section}.${id}`, editValue);
  };

  const handleAudioUpload = async (event, dateStr) => {
    if (!isAdmin) return;
    if (!supabaseStorageReady) {
      alert('Para subir archivos con reglas seguras de Supabase, este usuario tambien debe existir en Supabase Auth.');
      return;
    }
    const file = event.target.files[0];
    if (!file) return;

    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      alert(`El audio es muy grande (${(file.size / 1024 / 1024).toFixed(1)}MB).`);
      return;
    }

    setIsUploading(true);
    try {
      const cleanFileName = file.name.replace(/[^A-Z0-9.-]/gi, '_');
      const fileName = `${location.replace(/\s+/g, '_')}/${monthId}/${dateStr}_${Date.now()}_${cleanFileName}`;
      const { error } = await supabase.storage.from('alabanza').upload(fileName, file, {
        cacheControl: '3600',
        upsert: false
      });

      if (error) throw error;

      const { data: publicData } = supabase.storage.from('alabanza').getPublicUrl(fileName);
      const publicUrl = publicData?.publicUrl;

      if (publicUrl) {
        updateLocalCell(dateStr, 'audio', 'url', publicUrl);
        await saveSchedule(location, monthId, dateStr, 'audio.url', publicUrl);
      }
    } catch (error) {
      console.error('Error uploading audio:', error);
      alert(`Hubo un error al subir el audio: ${error.message || error}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleOutfitUpload = async (event) => {
    if (!isAdmin) return;
    if (!supabaseStorageReady) {
      alert('Para subir archivos con reglas seguras de Supabase, este usuario tambien debe existir en Supabase Auth.');
      return;
    }
    const file = event.target.files[0];
    if (!file) return;

    const maxSize = 15 * 1024 * 1024;
    if (file.size > maxSize) {
      alert(`El archivo es muy grande (${(file.size / 1024 / 1024).toFixed(1)}MB).`);
      return;
    }

    setIsUploadingOutfit(true);
    try {
      const fileName = `${location}/${monthId}/outfits_${Date.now()}.pdf`;
      const { error } = await supabase.storage.from('alabanza').upload(fileName, file, {
        contentType: 'application/pdf',
        upsert: true
      });

      if (error) throw error;

      const { data: publicData } = supabase.storage.from('alabanza').getPublicUrl(fileName);
      const publicUrl = publicData?.publicUrl;

      if (publicUrl) {
        updateLocalCell('metadata', 'outfits', 'url', publicUrl);
        await saveSchedule(location, monthId, 'metadata', 'outfits.url', publicUrl);
      }
    } catch (error) {
      console.error('Error uploading outfit PDF:', error);
      alert(`Hubo un error al subir el PDF: ${error.message || error}`);
    } finally {
      setIsUploadingOutfit(false);
    }
  };

  const handleAttendanceToggle = async (dateStr, roleId, currentStatus) => {
    const nextStatus = currentStatus === 'SI' ? 'NO' : currentStatus === 'NO' ? '' : 'SI';
    const musicianName = getCellValue(dateStr, 'musicians', roleId);

    updateLocalCell(dateStr, 'attendance', roleId, nextStatus);

    if (nextStatus === 'SI' && musicianName && snackFormUrl) {
      setCurrentMusicianForSnack(musicianName);
      setIsSnackModalOpen(true);
    }

    await saveAttendance(location, monthId, dateStr, roleId, nextStatus);
  };

  const handleSnackUrlChange = async (url) => {
    if (!isAdmin) return;
    const cleanUrl = getSafeSnackUrl(url);
    updateLocalCell('metadata', 'snack', 'url', cleanUrl);
    await saveSchedule(location, monthId, 'metadata', 'snack.url', cleanUrl);
  };

  const renderCell = (dateStr, section, id, className, defaultText = '-', colSpan = 1) => {
    const isEditing = editingCell?.dateStr === dateStr && editingCell?.section === section && editingCell?.id === id;
    const value = getCellValue(dateStr, section, id);
    const displayValue = value || defaultText;

    if (isEditing) {
      return (
        <td key={`${id}-${dateStr}`} className={className} colSpan={colSpan}>
          <input
            type="text"
            className="w-full rounded border border-indigo-500 bg-white px-1 py-1 text-center text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            value={editValue}
            onChange={(event) => setEditValue(event.target.value)}
            onBlur={() => handleSave(dateStr, section, id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleSave(dateStr, section, id);
              if (event.key === 'Escape') setEditingCell(null);
            }}
            autoFocus
          />
        </td>
      );
    }

    return (
      <td
        key={`${id}-${dateStr}`}
        className={`${className} ${isAdmin ? 'cursor-pointer' : ''}`}
        onDoubleClick={() => handleCellDblClick(dateStr, section, id, value)}
        colSpan={colSpan}
      >
        <div className="flex flex-col items-center justify-center space-y-1">
          <span className="block min-h-[1.5rem] w-full py-1">{displayValue}</span>
        </div>
      </td>
    );
  };

  const renderAttendanceCell = (dateStr, roleId) => {
    const status = data?.[dateStr]?.attendance?.[roleId];

    return (
      <td key={`asist-${roleId}-${dateStr}`} className="border-r border-slate-300 bg-white px-1 py-1 text-center">
        <div className="flex flex-col items-center space-y-1">
          <button
            onClick={() => handleAttendanceToggle(dateStr, roleId, status)}
            title={status === 'SI' ? 'Asiste' : status === 'NO' ? 'No asiste' : 'Pendiente'}
            className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold shadow-sm transition-all ${
              status === 'SI'
                ? 'bg-green-500 text-white shadow-green-100'
                : status === 'NO'
                  ? 'bg-red-500 text-white shadow-red-100'
                  : 'border border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100'
            }`}
          >
            {status === 'SI' ? 'SI' : status === 'NO' ? 'NO' : '?'}
          </button>
          {status === 'SI' && (
            <div className="flex flex-col items-center">
              <div className="text-[9px] font-bold uppercase leading-tight text-green-600">
                Inscrito a<br />refrigerio
              </div>
              {snackFormUrl && (
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    setIsSnackModalOpen(true);
                    setCurrentMusicianForSnack(getCellValue(dateStr, 'musicians', roleId));
                  }}
                  className="mt-1 text-[8px] font-medium text-indigo-500 underline hover:text-indigo-700"
                >
                  Abrir formulario
                </button>
              )}
            </div>
          )}
        </div>
      </td>
    );
  };

  const outfitsUrl = getCellValue('metadata', 'outfits', 'url');
  const snackFormUrl = getCellValue('metadata', 'snack', 'url');

  return (
    <div className="w-full space-y-4">
      {loading && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-800">
          Actualizando datos...
        </div>
      )}

      <div className="flex flex-col items-center justify-between rounded-lg border border-fuchsia-200 bg-fuchsia-50 p-4 shadow-sm sm:flex-row">
        <div className="mb-3 flex items-center font-bold text-fuchsia-800 sm:mb-0">
          <span className="mr-2 text-xl">PDF</span> OUTFITS DEL MES
        </div>
        <div className="flex w-full space-x-3 overflow-x-auto pb-1 sm:w-auto sm:pb-0">
          {outfitsUrl ? (
            <div className="flex space-x-2">
              <button
                onClick={() => setIsPdfModalOpen(true)}
                className="flex items-center justify-center whitespace-nowrap rounded-lg bg-fuchsia-600 px-4 py-2 text-sm font-bold text-white shadow transition hover:bg-fuchsia-700"
              >
                Ver PDF
              </button>
              {isAdmin && (
                <label className="flex cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-fuchsia-200 bg-white px-4 py-2 text-sm font-bold text-fuchsia-600 shadow-sm transition hover:bg-fuchsia-50">
                  {isUploadingOutfit ? 'Subiendo...' : 'Reemplazar'}
                  <input type="file" accept="application/pdf" className="hidden" onChange={handleOutfitUpload} disabled={isUploadingOutfit} />
                </label>
              )}
            </div>
          ) : isAdmin ? (
            <label className="flex w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-lg bg-fuchsia-600 px-6 py-2 text-sm font-bold text-white shadow transition hover:bg-fuchsia-700 sm:w-auto">
              {isUploadingOutfit ? 'Subiendo...' : 'Subir PDF de Outfits'}
              <input type="file" accept="application/pdf" className="hidden" onChange={handleOutfitUpload} disabled={isUploadingOutfit} />
            </label>
          ) : (
            <span className="text-sm font-medium text-fuchsia-700">Aun no hay PDF cargado</span>
          )}
        </div>
      </div>

      {(isAdmin || snackFormUrl) && (
        <div className="flex flex-col items-center justify-between space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4 shadow-sm sm:flex-row sm:space-y-0">
          <div className="flex items-center text-sm font-bold text-indigo-800">LINK FORMULARIO REFRIGERIO:</div>
          <div className="mx-0 w-full flex-grow sm:mx-4">
            {isAdmin ? (
              <input
                type="text"
                placeholder="Pega aqui el link de Google Forms de esta semana..."
                className="w-full rounded-lg border border-indigo-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                value={snackFormUrl || ''}
                onChange={(event) => handleSnackUrlChange(event.target.value)}
              />
            ) : (
              <div className="w-full rounded-lg border border-indigo-100 bg-white px-3 py-2 text-sm font-medium text-indigo-700">
                Formulario activo para quienes confirmen asistencia.
              </div>
            )}
          </div>
          <div className="text-center text-[10px] italic text-indigo-500 sm:text-right">
            Este link se abrira automaticamente cuando un musico marque "SI"
          </div>
        </div>
      )}

      {isPdfModalOpen && outfitsUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-sm sm:p-4">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b bg-slate-50 p-4">
              <h3 className="text-lg font-bold text-slate-800">Outfits: {monthName} {location}</h3>
              <div className="flex items-center space-x-2">
                <a href={outfitsUrl} target="_blank" rel="noopener noreferrer" download={`Outfits_${monthName}.pdf`} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700">
                  Descargar
                </a>
                <button onClick={() => setIsPdfModalOpen(false)} className="rounded-full p-2 text-slate-400 hover:bg-red-50 hover:text-red-500" title="Cerrar">
                  X
                </button>
              </div>
            </div>
            <div className="relative flex flex-grow flex-col overflow-hidden bg-slate-100 p-0">
              <iframe src={outfitsUrl} className="w-full flex-grow border-none" title="Outfits PDF Viewer" />
              <div className="flex flex-col items-center justify-between space-y-2 border-t bg-indigo-50 p-4 sm:flex-row sm:space-y-0">
                <div className="text-xs font-medium text-indigo-700">Si no ves el PDF, abre el archivo en pantalla completa.</div>
                <a href={outfitsUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700">
                  Abrir en pantalla completa
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {isSnackModalOpen && snackFormUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-md sm:p-4">
          <div className="flex h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b bg-indigo-600 p-4 text-white">
              <div className="flex flex-col">
                <h3 className="text-lg font-bold">Inscripcion a Refrigerio</h3>
                <p className="text-xs italic text-indigo-100">Hola {currentMusicianForSnack}, por favor completa tu inscripcion para el domingo.</p>
              </div>
              <button onClick={() => setIsSnackModalOpen(false)} className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white" title="Cerrar">
                X
              </button>
            </div>
            <div className="relative flex-grow overflow-hidden bg-slate-100 p-0">
              <iframe src={getSafeSnackUrl(snackFormUrl)} className="h-full w-full border-none" title="Google Form Refrigerio" />
            </div>
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto border-b border-slate-200 shadow sm:rounded-lg">
        {isAdmin && (
          <div className="mb-2 px-2 text-xs italic text-slate-500">
            Haz doble clic en cualquier celda para editar. Presiona Enter para guardar.
          </div>
        )}
        <table className="min-w-full divide-y divide-slate-200 border border-slate-300">
          <thead className="bg-[#8ec27c]">
            <tr>
              <th colSpan={(sundays.length * 2) + 1} className="border-b border-slate-400 px-6 py-3 text-center text-sm font-bold uppercase text-slate-900">
                PROGRAMACION {monthName} {location}
              </th>
            </tr>
            <tr>
              <th className="w-[12%] border-r border-slate-300 bg-slate-50 px-6 py-3 text-center text-sm font-semibold text-slate-800">Fecha</th>
              {sundays.map((sun) => (
                <React.Fragment key={sun.dateStr}>
                  <th className="border-r border-slate-300 bg-white px-6 py-3 text-center text-[11px] font-bold text-slate-800">{sun.dateStr}</th>
                  <th className="w-10 border-r border-slate-300 bg-slate-50 px-1 py-3 text-center text-[10px] font-bold text-slate-600">Asist.</th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {SCHEDULE_ROLES.map((role) => (
              <tr key={role.id} className="transition-colors hover:bg-slate-50">
                <td className="border-r border-slate-300 bg-slate-50 px-4 py-3 text-center text-xs font-semibold text-slate-800">{role.label}</td>
                {sundays.map((sun) => (
                  <React.Fragment key={sun.dateStr}>
                    {renderCell(sun.dateStr, 'musicians', role.id, 'border-r border-slate-300 px-2 py-1 text-center text-[13px] text-slate-700 hover:bg-indigo-50')}
                    {renderAttendanceCell(sun.dateStr, role.id)}
                  </React.Fragment>
                ))}
              </tr>
            ))}

            <tr className="bg-[#b3d4a6]">
              <td className="border-r border-slate-300 px-6 py-4 text-center text-sm font-bold text-slate-800">Voces</td>
              {sundays.map((sun) => renderCell(sun.dateStr, 'voices', 'list', 'border-r border-slate-300 px-2 py-1 text-center text-xs font-medium text-slate-900 hover:bg-green-100 md:text-[13px]', 'Luz - Monica - Camila', 2))}
            </tr>

            <tr>
              <td rowSpan={5} className="border-r border-slate-300 bg-slate-50 px-6 py-4 text-center align-middle text-sm font-bold text-slate-800">Temas</td>
              {sundays.map((sun) => renderCell(sun.dateStr, 'songs', 'theme1', 'border-b border-r border-slate-100 border-r-slate-300 px-2 py-1 text-center text-[13px] text-slate-700 hover:bg-slate-50', 'Tema 1', 2))}
            </tr>
            {[1, 2, 3, 4].map((themeIndex) => (
              <tr key={`tema-row-${themeIndex}`}>
                {sundays.map((sun) => renderCell(sun.dateStr, 'songs', `theme${themeIndex + 2}`, 'border-b border-r border-slate-100 border-r-slate-300 px-2 py-1 text-center text-[13px] text-slate-700 hover:bg-slate-50', `Tema ${themeIndex + 2}`, 2))}
              </tr>
            ))}

            <tr className="bg-slate-100">
              <td colSpan={(sundays.length * 2) + 1} className="border-b border-slate-300 px-6 py-2 text-left text-sm font-bold text-slate-800">Eventos</td>
            </tr>
            {SCHEDULE_EVENTS.map((eventItem) => (
              <tr key={eventItem.id} className="transition-colors hover:bg-slate-50">
                <td className="border-r border-slate-300 bg-slate-50 px-6 py-3 text-center text-xs font-bold uppercase text-slate-800">{eventItem.label}</td>
                {sundays.map((sun) => renderCell(sun.dateStr, 'events', eventItem.id, 'border-r border-slate-300 px-2 py-1 text-center text-[13px] text-slate-700 hover:bg-indigo-50', '-', 2))}
              </tr>
            ))}

            <tr className="bg-indigo-50">
              <td className="border-r border-slate-300 px-6 py-3 text-center text-sm font-bold text-slate-800">
                Audios de Practica
                {isUploading && <span className="mt-1 block text-xs text-indigo-500">Subiendo...</span>}
              </td>
              {sundays.map((sun) => {
                const audioUrl = getCellValue(sun.dateStr, 'audio', 'url');
                return (
                  <td key={`audio-${sun.dateStr}`} className="border-r border-slate-300 px-3 py-2 text-center align-middle" colSpan={2}>
                    {audioUrl ? (
                      <div className="flex flex-col items-center space-y-2">
                        <audio src={audioUrl} controls className="h-8 w-full max-w-[150px] text-xs" />
                        {isAdmin && (
                          <label className="cursor-pointer text-xs text-indigo-600 underline hover:text-indigo-800">
                            Reemplazar
                            <input type="file" accept="audio/mp3,audio/*" className="hidden" onChange={(event) => handleAudioUpload(event, sun.dateStr)} disabled={isUploading} />
                          </label>
                        )}
                      </div>
                    ) : isAdmin ? (
                      <label className="inline-flex cursor-pointer items-center justify-center rounded-full border border-indigo-500 bg-white px-3 py-1 text-xs font-medium text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50">
                        Subir MP3
                        <input type="file" accept="audio/mp3,audio/*" className="hidden" onChange={(event) => handleAudioUpload(event, sun.dateStr)} disabled={isUploading} />
                      </label>
                    ) : (
                      <span className="text-xs text-slate-400">-</span>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ScheduleGrid;
