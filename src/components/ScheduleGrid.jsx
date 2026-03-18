import React, { useState, useEffect } from 'react';
import { saveSchedule, getMonthSchedule, getSundaysInMonth } from '../utils/firebaseServices';
import { supabase } from '../utils/supabaseClient';

// Constantes para definir la estructura de la tabla (filas) de acuerdo a la imagen
const SCHEDULE_ROLES = [
  { id: 'talkBack', label: 'TALK BACK', type: 'musician' },
  { id: 'piano1', label: 'Piano 1', type: 'musician' },
  { id: 'piano2', label: 'Piano 2', type: 'musician' },
  { id: 'guitarraAcustica', label: 'Guitarra Acústica', type: 'musician' },
  { id: 'guitarraElectrica', label: 'Guitarra Eléctrica', type: 'musician' },
  { id: 'bajo', label: 'Bajo', type: 'musician' },
  { id: 'bateria', label: 'Batería', type: 'musician' }
];

const SCHEDULE_EVENTS = [
  { id: 'ofrenda', label: 'OFRENDA' },
  { id: 'llamadoNuevos', label: 'LLAMADO NUEVOS' },
  { id: 'cenaSenor', label: 'CENA DEL SEÑOR' }
];

// Helper para convertir el id de input a campo exacto de firebase
const getFieldPath = (section, id) => {
  return `${section}.${id}`;
};

const ScheduleGrid = ({ location, monthName, monthId }) => {
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  
  const [editingCell, setEditingCell] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  
  // Estados para Outfits PDF
  const [isUploadingOutfit, setIsUploadingOutfit] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  
  // Estados para Refrigerio
  const [isSnackModalOpen, setIsSnackModalOpen] = useState(false);
  const [currentMusicianForSnack, setCurrentMusicianForSnack] = useState("");

  const sundays = getSundaysInMonth(monthId);

  // Cargar datos al montar o cambiar sede/mes
  useEffect(() => {
    let isMounted = true;
    
    const fetchData = async () => {
      try {
        setLoading(true);
        // Usamos monthId (ej. "01-2026") para la base de datos
        const scheduleData = await getMonthSchedule(location, monthId);
        if (isMounted) {
          setData(scheduleData || {});
          setLoading(false);
        }
      } catch (error) {
        console.error("Error al cargar la programación:", error);
        if (isMounted) {
          setData({});
          setLoading(false);
        }
      }
    };
    
    fetchData();
    
    return () => {
      isMounted = false;
    };
  }, [location, monthId]);

  // Manejar doble clic para editar
  const handleCellDblClick = (dateStr, section, id, currentValue) => {
    setEditingCell({ dateStr, section, id });
    setEditValue(currentValue || "");
  };

  // Manejar el guardado al presionar Enter o perder foco
  const handleSave = async (dateStr, section, id) => {
    if (editingCell) {
      // Optimistic update
      const fieldPath = getFieldPath(section, id);
      const newData = { ...data };
      if (!newData[dateStr]) newData[dateStr] = {};
      if (!newData[dateStr][section]) newData[dateStr][section] = {};
      newData[dateStr][section][id] = editValue;
      setData(newData);
      
      setEditingCell(null);
      
      // Save to Firebase
      await saveSchedule(location, monthId, dateStr, fieldPath, editValue);
    }
  };

  // Helper para obtener el valor actual de forma segura
  const getCellValue = (dateStr, section, id) => {
    return data?.[dateStr]?.[section]?.[id] || "";
  };

  const handleAudioUpload = async (event, dateStr) => {
    const file = event.target.files[0];
    if (!file) return;

    // Límite de Supabase (por defecto suele ser 50MB, pero se puede subir en el panel)
    const MAX_SIZE = 100 * 1024 * 1024; 
    if (file.size > MAX_SIZE) {
      alert(`El audio es muy grande (${(file.size / 1024 / 1024).toFixed(1)}MB). Por favor, intenta subir un archivo más pequeño o aumenta el límite en tu panel de Supabase.`);
      return;
    }

    console.log("--- INICIANDO SUBIDA DE AUDIO ---");
    console.log("Archivo seleccionado:", file.name, "Tamaño:", (file.size / 1024 / 1024).toFixed(2), "MB");
    
    setIsUploading(true);
    try {
      // Limpiar el nombre del archivo de espacios y caracteres especiales
      const cleanFileName = file.name.replace(/[^A-Z0-9.-]/gi, '_');
      const fileName = `${location.replace(/\s+/g, '_')}/${monthId}/${dateStr}_${Date.now()}_${cleanFileName}`;
      
      console.log("Bucket destino: 'alabanza'");
      console.log("Ruta generada:", fileName);
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('alabanza')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        console.error("DEBUG: Error retornado por Supabase:", uploadError);
        if (uploadError.message?.includes("exceeded the maximum allowed size")) {
            alert("Error: El archivo es demasiado grande para tu configuración de Supabase.");
        }
        throw uploadError;
      }

      console.log("Subida exitosa, obteniendo URL pública...");
      const { data: { publicUrl } } = supabase.storage
        .from('alabanza')
        .getPublicUrl(fileName);
      
      console.log("URL Pública obtenida:", publicUrl);

      if (publicUrl) {
        // Optimistic update
        const newData = { ...data };
        if (!newData[dateStr]) newData[dateStr] = {};
        if (!newData[dateStr]['audio']) newData[dateStr]['audio'] = {};
        newData[dateStr]['audio']['url'] = publicUrl;
        setData(newData);

        // Firebase save
        console.log("Guardando URL en Firebase...");
        await saveSchedule(location, monthId, dateStr, "audio.url", publicUrl);
        console.log("Firebase guardado con éxito.");
      }
    } catch (error) {
      console.error("Error FATAL en subida de audio:", error);
      alert("Hubo un error al subir el audio: " + (error.message || error));
    } finally {
      console.log("--- FIN DEL PROCESO DE SUBIDA ---");
      setIsUploading(false);
    }
  };

  const handleOutfitUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Supabase Free Tier is standardly 50MB per file
    const MAX_SIZE = 15 * 1024 * 1024; 
    if (file.size > MAX_SIZE) {
      alert(`El archivo es muy grande (${(file.size / 1024 / 1024).toFixed(1)}MB). Por favor, usa uno más pequeño.`);
      return;
    }

    setIsUploadingOutfit(true);
    try {
      const fileName = `${location}/${monthId}/outfits_${Date.now()}.pdf`;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('alabanza')
        .upload(fileName, file, {
          contentType: 'application/pdf',
          upsert: true
        });

      if (uploadError) {
        console.error("Supabase Upload Error:", uploadError);
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('alabanza')
        .getPublicUrl(fileName);
      
      if (publicUrl) {
          console.log("PDF Uploaded to Supabase Successfully");
          alert("¡PDF de Outfits subido con éxito!");
          
          // Optimistic update
          const newData = { ...data };
          if (!newData['metadata']) newData['metadata'] = {};
          if (!newData['metadata']['outfits']) newData['metadata']['outfits'] = {};
          newData['metadata']['outfits']['url'] = publicUrl;
          setData(newData);

          // Firebase save
          await saveSchedule(location, monthId, 'metadata', "outfits.url", publicUrl);
        }
    } catch (error) {
      console.error("Error uploading outfit PDF to Supabase:", error);
      alert("Hubo un error al subir el PDF: " + (error.message || error));
    } finally {
      setIsUploadingOutfit(false);
    }
  };

  const handleAttendanceToggle = async (dateStr, roleId, currentStatus) => {
    const nextStatus = currentStatus === 'SI' ? 'NO' : (currentStatus === 'NO' ? '' : 'SI');
    const musicianName = getCellValue(dateStr, 'musicians', roleId);
    
    // Optimistic update for UI
    const newData = { ...data };
    if (!newData[dateStr]) newData[dateStr] = {};
    if (!newData[dateStr]['attendance']) newData[dateStr]['attendance'] = {};
    newData[dateStr]['attendance'][roleId] = nextStatus;
    setData(newData);

    // Si confirma asistencia, abrir el modal del formulario de refrigerio de forma optimista
    if (nextStatus === 'SI') {
      if (musicianName) {
        console.log("Opening snack modal for:", musicianName);
        setCurrentMusicianForSnack(musicianName);
        setIsSnackModalOpen(true);
      } else {
        console.warn("No musician name found for attendance toggle");
      }
    }

    // Save to Firebase 
    await saveSchedule(location, monthId, dateStr, `attendance.${roleId}`, nextStatus);
  };

  const getSafeSnackUrl = (url) => {
    if (!url) return "";
    let cleanUrl = url.trim();
    if (cleanUrl.includes('/edit')) {
      return cleanUrl.split('/edit')[0] + '/viewform?embedded=true';
    }
    if (cleanUrl && !cleanUrl.includes('viewform') && !cleanUrl.includes('embedded=true')) {
       // Si es un link corto o directo, intentar que sea embebible
       return cleanUrl + (cleanUrl.includes('?') ? '&' : '?') + 'embedded=true';
    }
    return cleanUrl;
  };

  // Renderizar celda (modo vista o edición)
  const renderCell = (dateStr, section, id, className, defaultText = "-", colSpan = 1) => {
    const isEditing = editingCell?.dateStr === dateStr && editingCell?.section === section && editingCell?.id === id;
    const value = getCellValue(dateStr, section, id);
    const displayValue = value || defaultText;

    if (isEditing) {
      return (
        <td key={`${id}-${dateStr}`} className={className} colSpan={colSpan}>
          <input
            type="text"
            className="w-full text-center bg-white border border-indigo-500 rounded px-1 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => handleSave(dateStr, section, id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave(dateStr, section, id);
              if (e.key === 'Escape') setEditingCell(null);
            }}
            autoFocus
          />
        </td>
      );
    }

    return (
      <td 
        key={`${id}-${dateStr}`} 
        className={className}
        onDoubleClick={() => handleCellDblClick(dateStr, section, id, value)}
        colSpan={colSpan}
      >
        <div className="flex flex-col items-center justify-center space-y-1">
          <span className="block w-full py-1 min-h-[1.5rem]">{displayValue}</span>
        </div>
      </td>
    );
  };

  const renderAttendanceCell = (dateStr, roleId) => {
    const status = data?.[dateStr]?.attendance?.[roleId];
    return (
      <td key={`asist-${roleId}-${dateStr}`} className="py-1 px-1 border-r border-slate-300 text-center bg-white">
        <div className="flex flex-col items-center space-y-1">
          <button
            onClick={() => handleAttendanceToggle(dateStr, roleId, status)}
            title={status === 'SI' ? 'Asiste' : status === 'NO' ? 'No asiste' : 'Pendiente'}
            className={`w-7 h-7 mx-auto rounded-full font-bold text-[10px] flex items-center justify-center transition-all shadow-sm ${
              status === 'SI' 
              ? 'bg-green-500 text-white shadow-green-100' 
              : status === 'NO'
              ? 'bg-red-500 text-white shadow-red-100'
              : 'bg-slate-50 text-slate-400 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {status === 'SI' ? '✔' : status === 'NO' ? '✖' : '?'}
          </button>
          {status === 'SI' && (
            <div className="flex flex-col items-center">
              <div className="text-[9px] font-bold text-green-600 leading-tight uppercase animate-pulse">
                Inscrito a<br/>refrigerio
              </div>
              {snackFormUrl && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSnackModalOpen(true);
                    setCurrentMusicianForSnack(getCellValue(dateStr, 'musicians', roleId));
                  }}
                  className="mt-1 text-[8px] text-indigo-500 hover:text-indigo-700 underline font-medium"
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

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Cargando programación...</div>;
  }

  const outfitsUrl = getCellValue('metadata', 'outfits', 'url');
  const snackFormUrl = getCellValue('metadata', 'snack', 'url');

  const handleSnackUrlChange = async (url) => {
    let cleanUrl = url.trim();
    if (cleanUrl.includes('/edit')) {
      cleanUrl = cleanUrl.split('/edit')[0] + '/viewform?embedded=true';
    } else if (cleanUrl && !cleanUrl.includes('embedded=true')) {
      cleanUrl += (cleanUrl.includes('?') ? '&' : '?') + 'embedded=true';
    }

    // Optimistic update
    const newData = { ...data };
    if (!newData['metadata']) newData['metadata'] = {};
    if (!newData['metadata']['snack']) newData['metadata']['snack'] = {};
    newData['metadata']['snack']['url'] = cleanUrl;
    setData(newData);

    // Firebase save
    await saveSchedule(location, monthId, 'metadata', "snack.url", cleanUrl);
  };

  return (
    <div className="w-full space-y-4">
      {/* BANNER DE OUTFITS DEL MES */}
      <div className="flex flex-col sm:flex-row justify-between items-center bg-fuchsia-50 p-4 rounded-lg border border-fuchsia-200 shadow-sm">
        <div className="font-bold text-fuchsia-800 mb-3 sm:mb-0 flex items-center hidden sm:flex">
          <span className="text-xl mr-2">👗</span> OUTFITS DEL MES
        </div>
        <div className="font-bold text-fuchsia-800 mb-3 sm:mb-0 flex items-center sm:hidden">
          <span className="text-xl mr-2">👗</span> OUTFITS
        </div>
        
        <div className="flex space-x-3 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          {outfitsUrl ? (
            <div className="flex flex-col items-end space-y-1">
              <div className="flex space-x-2">
                <button 
                  onClick={() => setIsPdfModalOpen(true)} 
                  className="px-4 py-2 bg-fuchsia-600 text-white text-sm font-bold rounded-lg shadow hover:bg-fuchsia-700 transition flex justify-center items-center whitespace-nowrap"
                >
                  👁️ Ver PDF
                </button>
                <label className="cursor-pointer px-4 py-2 bg-white text-fuchsia-600 text-sm font-bold rounded-lg border border-fuchsia-200 shadow-sm hover:bg-fuchsia-50 transition flex justify-center items-center whitespace-nowrap">
                  {isUploadingOutfit ? "Subiendo..." : "🔄 Reemplazar"}
                  <input type="file" accept="application/pdf" className="hidden" onChange={handleOutfitUpload} disabled={isUploadingOutfit} />
                </label>
              </div>
            </div>
          ) : (
             <label className="w-full sm:w-auto cursor-pointer px-6 py-2 bg-fuchsia-600 text-white text-sm font-bold rounded-lg shadow hover:bg-fuchsia-700 transition flex justify-center items-center whitespace-nowrap">
              {isUploadingOutfit ? "Subiendo..." : "📤 Subir PDF de Outfits"}
              <input type="file" accept="application/pdf" className="hidden" onChange={handleOutfitUpload} disabled={isUploadingOutfit} />
            </label>
          )}
        </div>
      </div>

      {/* CONFIGURACIÓN DE REFRIGERIO */}
      <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200 shadow-sm flex flex-col sm:flex-row items-center justify-between space-y-3 sm:space-y-0">
        <div className="flex items-center text-indigo-800 font-bold text-sm">
          <span className="text-xl mr-2">🥯</span> LINK FORMULARIO REFRIGERIO:
        </div>
        <div className="flex-grow mx-0 sm:mx-4 w-full">
          <input 
            type="text" 
            placeholder="Pega aquí el link de Google Forms de esta semana..." 
            className="w-full px-3 py-2 text-sm border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            value={snackFormUrl || ""}
            onChange={(e) => handleSnackUrlChange(e.target.value)}
          />
        </div>
        <div className="text-[10px] text-indigo-500 italic text-center sm:text-right">
          Este link se abrirá automáticamente cuando un músico marque "SI"
        </div>
      </div>

      {/* MODAL VISOR DE PDF */}
      {isPdfModalOpen && outfitsUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-4 border-b bg-slate-50">
              <h3 className="text-lg font-bold text-slate-800 flex items-center">
                <span className="text-xl mr-2">👗</span> Outfits: {monthName} {location}
              </h3>
            <div className="flex items-center space-x-2">
                <a 
                  href={outfitsUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  download={`Outfits_${monthName}.pdf`}
                  className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg font-medium transition flex items-center"
                >
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                  Descargar
                </a>
                <button 
                  onClick={() => setIsPdfModalOpen(false)} 
                  className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-colors focus:outline-none"
                  title="Cerrar"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                </button>
              </div>
            </div>
            <div className="flex-grow bg-slate-100 p-0 overflow-hidden relative flex flex-col">
              {/* Opción 1: Iframe directo */}
              <iframe 
                src={outfitsUrl}
                className="w-full flex-grow border-none" 
                title="Outfits PDF Viewer" 
              />
              
              {/* Mensaje de ayuda en el pie del modal mejorado */}
              <div className="p-4 bg-indigo-50 border-t flex flex-col sm:flex-row justify-between items-center space-y-2 sm:space-y-0">
                <div className="text-xs text-indigo-700 font-medium">
                  ⚠️ ¿No ves nada? Algunos navegadores bloquean archivos externos.
                </div>
                <div className="flex space-x-3">
                  <a 
                    href={outfitsUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-lg shadow-sm hover:bg-indigo-700 transition"
                  >
                    🚀 ABRIR EN PANTALLA COMPLETA
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORMULARIO DE REFRIGERIO */}
      {isSnackModalOpen && snackFormUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-md">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[95vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="flex justify-between items-center p-4 border-b bg-indigo-600 text-white">
              <div className="flex flex-col">
                <h3 className="text-lg font-bold flex items-center">
                  <span className="text-xl mr-2">🥯</span> Inscripción a Refrigerio
                </h3>
                <p className="text-xs text-indigo-100 italic">Hola {currentMusicianForSnack}, por favor completa tu inscripción para el domingo.</p>
              </div>
              <button 
                onClick={() => setIsSnackModalOpen(false)} 
                className="text-white/80 hover:text-white hover:bg-white/10 p-2 rounded-full transition-colors focus:outline-none"
                title="Cerrar"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>
            <div className="flex-grow bg-slate-100 p-0 overflow-hidden relative">
              <iframe 
                src={getSafeSnackUrl(snackFormUrl)}
                className="w-full h-full border-none" 
                title="Google Form Refrigerio" 
              />
            </div>
          </div>
        </div>
      )}

      {/* GRID DE PROGRAMACION */}
      <div className="overflow-x-auto w-full shadow border-b border-slate-200 sm:rounded-lg">
        <div className="mb-2 text-xs text-slate-500 italic px-2">💡 Haz doble clic en cualquier celda para editar (ej: Nombre del músico, tema, etc). Presiona Enter para guardar.</div>
      <table className="min-w-full divide-y divide-slate-200 border border-slate-300">
        <thead className="bg-[#8ec27c]">
          <tr>
            <th scope="col" colSpan={(sundays.length * 2) + 1} className="py-3 px-6 text-center text-sm font-bold text-slate-900 border-b border-slate-400 uppercase">
              PROGRAMACIÓN {monthName} {location}
            </th>
          </tr>
          <tr>
            <th scope="col" className="w-[12%] py-3 px-6 text-center text-sm font-semibold text-slate-800 border-r border-slate-300 bg-slate-50">
              Fecha
            </th>
            {sundays.map((sun, idx) => (
              <React.Fragment key={idx}>
                <th scope="col" className="py-3 px-6 text-center text-[11px] font-bold text-slate-800 border-r border-slate-300 bg-white">
                  {sun.dateStr}
                </th>
                <th scope="col" className="w-10 py-3 px-1 text-center text-[10px] font-bold text-slate-600 border-r border-slate-300 bg-slate-50">
                  Asist.
                </th>
              </React.Fragment>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-slate-200">
          
          {/* SECCIÓN MUSICOS */}
          {SCHEDULE_ROLES.map((role) => (
            <tr key={role.id} className="hover:bg-slate-50 transition-colors">
              <td className="py-3 px-4 text-xs font-semibold text-slate-800 border-r border-slate-300 bg-slate-50 text-center">
                {role.label}
              </td>
              {sundays.map((sun) => (
                <React.Fragment key={sun.dateStr}>
                  {renderCell(sun.dateStr, 'musicians', role.id, "py-1 px-2 text-[13px] text-slate-700 border-r border-slate-300 text-center cursor-pointer hover:bg-indigo-50")}
                  {renderAttendanceCell(sun.dateStr, role.id)}
                </React.Fragment>
              ))}
            </tr>
          ))}

          {/* SECCIÓN VOCES */}
          <tr className="bg-[#b3d4a6]">
             <td className="py-4 px-6 text-sm font-bold text-slate-800 border-r border-slate-300 text-center">
                Voces
              </td>
              {sundays.map((sun) => 
                renderCell(sun.dateStr, 'voices', 'list', "py-1 px-2 text-xs md:text-[13px] font-medium text-slate-900 border-r border-slate-300 text-center cursor-pointer hover:bg-green-100", "Luz - Mónica - Camila", 2)
              )}
          </tr>

          {/* SECCIÓN TEMAS */}
          <tr>
             <td rowSpan={5} className="py-4 px-6 text-sm font-bold text-slate-800 border-r border-slate-300 text-center align-middle bg-slate-50">
                Temas
              </td>
              {sundays.map((sun) => 
                renderCell(sun.dateStr, 'songs', 'theme1', "py-1 px-2 text-[13px] text-slate-700 border-r border-slate-300 border-b border-slate-100 text-center cursor-pointer hover:bg-slate-50", "Tema 1", 2)
              )}
          </tr>
          {[1,2,3,4].map((temaIndex) => (
             <tr key={`tema-row-${temaIndex}`}>
             {sundays.map((sun) => 
               renderCell(sun.dateStr, 'songs', `theme${temaIndex + 2}`, "py-1 px-2 text-[13px] text-slate-700 border-r border-slate-300 border-b border-slate-100 text-center cursor-pointer hover:bg-slate-50", `Tema ${temaIndex + 2}`, 2)
             )}
           </tr>
          ))}

          {/* SECCIÓN EVENTOS */}
          <tr className="bg-slate-100">
            <td colSpan={(sundays.length * 2) + 1} className="py-2 px-6 text-sm font-bold text-slate-800 border-b border-slate-300 text-left">
              Eventos
            </td>
          </tr>
          {SCHEDULE_EVENTS.map((evento) => (
             <tr key={evento.id} className="hover:bg-slate-50 transition-colors">
              <td className="py-3 px-6 text-xs font-bold text-slate-800 border-r border-slate-300 uppercase bg-slate-50 text-center">
                {evento.label}
              </td>
              {sundays.map((sun) => 
                renderCell(sun.dateStr, 'events', evento.id, "py-1 px-2 text-[13px] text-slate-700 border-r border-slate-300 text-center cursor-pointer hover:bg-indigo-50", "-", 2)
              )}
            </tr>
          ))}

          {/* SECCIÓN AUDIOS */}
          <tr className="bg-indigo-50">
            <td className="py-3 px-6 text-sm font-bold text-slate-800 border-r border-slate-300 text-center">
              Audios de Práctica
              {isUploading && <span className="block text-xs text-indigo-500 mt-1">Subiendo...</span>}
            </td>
            {sundays.map((sun) => {
              const audioUrl = getCellValue(sun.dateStr, 'audio', 'url');
              return (
                <td key={`audio-${sun.dateStr}`} className="py-2 px-3 text-center border-r border-slate-300 align-middle" colSpan={2}>
                  {audioUrl ? (
                    <div className="flex flex-col items-center space-y-2">
                       <audio src={audioUrl} controls className="w-full max-w-[150px] h-8 text-xs" />
                       <label className="cursor-pointer text-xs text-indigo-600 hover:text-indigo-800 underline">
                         Reemplazar
                         <input type="file" accept="audio/mp3,audio/*" className="hidden" onChange={(e) => handleAudioUpload(e, sun.dateStr)} disabled={isUploading} />
                       </label>
                    </div>
                  ) : (
                    <label className="cursor-pointer inline-flex items-center justify-center px-3 py-1 border border-indigo-500 text-xs font-medium rounded-full text-indigo-700 bg-white hover:bg-indigo-50 shadow-sm transition-colors">
                      Subir MP3
                      <input type="file" accept="audio/mp3,audio/*" className="hidden" onChange={(e) => handleAudioUpload(e, sun.dateStr)} disabled={isUploading} />
                    </label>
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
