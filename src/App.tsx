import { useState, useEffect, useRef, useCallback } from 'react';
import { User } from '@supabase/supabase-js';
import { EvaluacionData } from './types';
import Navigation from './components/Navigation';
import DataEntryView from './components/DataEntryView';
import ReportsView from './components/ReportsView';
import InformeFinalView from './components/InformeFinalView';
import RecomendacionesIAView from './components/RecomendacionesIAView';
import AuthModal from './components/AuthModal';
import { MatriculadosEntry } from './services/reportCalculations';
import { loadMatriculados, deleteMatriculados } from './services/matriculadosService';
import {
  isSupabaseConfigured,
  onAuthStateChange,
  signOut,
  saveEvaluacionData,
  loadEvaluacionData,
  getCiclosDisponibles,
  deleteEvaluacionData,
  publishReport,
  loadPublicReport,
  getPublicCiclos,
} from './services/supabaseService';
import { getCicloFromDate, normalizarCarreras, normalizarEvaluaciones, claveDocente } from './config/universityStructure';
import './App.css';

const CICLO_DEFAULT = getCicloFromDate();
const LS_KEY = (ciclo: string) => `evaluacionDatos_${ciclo}`;

function App() {
  const [vistaActual, setVistaActual] = useState<'datos' | 'reportes' | 'informe' | 'recomendaciones'>('datos');
  const [datos, setDatos] = useState<EvaluacionData[]>([]);
  const [graficosElements, setGraficosElements] = useState<HTMLElement[]>([]);
  const [matriculados, setMatriculados] = useState<MatriculadosEntry[]>([]);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [cicloActual, setCicloActual] = useState(CICLO_DEFAULT);
  const [ciclosDisponibles, setCiclosDisponibles] = useState<string[]>([]);
  const [ciclosPublicos, setCiclosPublicos] = useState<string[]>([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register' | 'reset'>('login');
  const [loadingData, setLoadingData] = useState(false);
  const [publishMsg, setPublishMsg] = useState('');

  // Ref para acceder al cicloActual sin recrear el efecto de auth
  const cicloRef = useRef<string>(CICLO_DEFAULT);
  useEffect(() => { cicloRef.current = cicloActual; }, [cicloActual]);

  // true mientras `datos` venga del reporte público (anonimizado): esos datos
  // nunca deben persistirse en la cuenta ni en localStorage.
  const datosPublicosRef = useRef(false);

  async function loadPublicDataForAnon(ciclo: string) {
    if (!isSupabaseConfigured()) return;
    setLoadingData(true);
    // Elimina datos personales antes de exponer al público
    const anonimizar = (d: EvaluacionData): EvaluacionData => ({ ...d, docente: '' });
    try {
      const [ciclos, report] = await Promise.all([getPublicCiclos(), loadPublicReport(ciclo)]);
      setCiclosPublicos(ciclos);
      datosPublicosRef.current = true;
      if (report) {
        setDatos(report.datos.map(anonimizar));
        setMatriculados(report.matriculados);
      } else if (ciclos.length > 0 && ciclos[0] !== ciclo) {
        // El ciclo actual no tiene encuesta publicada aún: mostrar el más reciente disponible
        const fallback = await loadPublicReport(ciclos[0]);
        setCicloActual(ciclos[0]);
        setDatos((fallback?.datos ?? []).map(anonimizar));
        setMatriculados(fallback?.matriculados ?? []);
      } else {
        setDatos([]);
        setMatriculados([]);
      }
    } catch (err) {
      console.error('Error cargando datos públicos:', err);
      setDatos([]);
    } finally {
      setLoadingData(false);
    }
  }

  // ── Auth state ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      loadPublicDataForAnon(CICLO_DEFAULT);
      return;
    }

    const unsubscribe = onAuthStateChange(async (user, event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setAuthInitialMode('reset');
        setShowAuthModal(true);
        return;
      }
      if (user) {
        setCurrentUser(user);
        if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
          await loadUserData(user, cicloRef.current);
        }
      } else {
        setCurrentUser(null);
        setCiclosDisponibles([]);
        setMatriculados([]);
        if (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT') {
          setVistaActual('reportes');
          await loadPublicDataForAnon(cicloRef.current);
        }
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadUserData(_user: User, ciclo: string) {
    setLoadingData(true);
    try {
      if (isSupabaseConfigured()) {
        const ciclos = await getCiclosDisponibles();
        setCiclosDisponibles(ciclos);

        const [datosCiclo, matr] = await Promise.all([
          loadEvaluacionData(ciclo),
          loadMatriculados(ciclo),
        ]);
        setMatriculados(matr);

        if (datosCiclo !== null) {
          datosPublicosRef.current = false;
          setDatos(datosCiclo);
          localStorage.setItem(LS_KEY(ciclo), JSON.stringify(datosCiclo));
          return;
        }
      }
      datosPublicosRef.current = false;
      const local = localStorage.getItem(LS_KEY(ciclo));
      if (local) {
        const parsed = JSON.parse(local);
        setDatos(Array.isArray(parsed) ? normalizarEvaluaciones(normalizarCarreras(parsed), ciclo) : []);
      } else {
        setDatos([]);
      }
    } catch (err) {
      console.error('Error cargando datos:', err);
    } finally {
      setLoadingData(false);
    }
  }

  // ── Cambio de ciclo ─────────────────────────────────────────────────────
  const handleCicloChange = async (nuevoCiclo: string) => {
    if (datos.length > 0 && currentUser) {
      await saveEvaluacionData(cicloActual, datos);
    }
    // Vaciar datos junto con el cambio de ciclo: si no, el efecto de persistencia
    // vería (ciclo nuevo, datos viejos) y los copiaría al ciclo nuevo.
    setDatos([]);
    setCicloActual(nuevoCiclo);
    setMatriculados([]);
    if (currentUser) {
      await loadUserData(currentUser, nuevoCiclo);
    } else {
      await loadPublicDataForAnon(nuevoCiclo);
    }
  };

  // ── Persistencia de datos ───────────────────────────────────────────────
  const savingRef = useRef(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Al iniciar sesión, currentUser cambia antes de que lleguen los datos del
    // usuario: sin este corte se guardaría el reporte público sin docentes.
    if (datosPublicosRef.current) return;

    // localStorage siempre como backup
    try {
      if (datos.length > 0) {
        localStorage.setItem(LS_KEY(cicloActual), JSON.stringify(datos));
      }
    } catch (err) {
      console.error('Error guardando en localStorage:', err);
    }

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(() => {
      if (savingRef.current || datosPublicosRef.current) return;
      savingRef.current = true;

      const save = async () => {
        try {
          if (isSupabaseConfigured() && currentUser && datos.length > 0) {
            await saveEvaluacionData(cicloActual, datos);
            // Actualizar lista de ciclos disponibles
            const ciclos = await getCiclosDisponibles();
            setCiclosDisponibles(ciclos);
          }
        } catch (err) {
          console.error('Error al guardar en Supabase:', err);
        } finally {
          savingRef.current = false;
        }
      };

      save();
    }, 2000);

    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [datos, cicloActual, currentUser]);

  // ── Handlers de datos ───────────────────────────────────────────────────
  const handleDataAdd = (newData: EvaluacionData) => {
    setDatos(prev => [...prev, newData]);
  };

  const handleDataImport = async (newData: EvaluacionData[], ciclo: string) => {
    // Upsert: los nuevos registros reemplazan a los existentes con mismo
    // docente+curso+sección. El nombre se compara con claveDocente para que
    // "APELLIDOS NOMBRES" (Forms) y "APELLIDOS, NOMBRES" (intranet) coincidan,
    // y la sección evita que una fila de Forms pise a una de intranet.
    const upsert = (existing: EvaluacionData[], incoming: EvaluacionData[]) => {
      const key = (d: EvaluacionData) =>
        `${claveDocente(d.docente)}||${d.curso}||${d.seccion}`.toLowerCase().trim();
      const incomingKeys = new Set(incoming.map(key));
      return normalizarEvaluaciones([...existing.filter(d => !incomingKeys.has(key(d))), ...incoming], ciclo);
    };

    if (ciclo !== cicloActual) {
      if (datos.length > 0 && currentUser) {
        await saveEvaluacionData(cicloActual, datos);
      }
      const existingData = currentUser ? (await loadEvaluacionData(ciclo) || []) : [];
      const merged = upsert(existingData, normalizarEvaluaciones(newData, ciclo));
      setCicloActual(ciclo);
      setDatos(merged);
      localStorage.setItem(LS_KEY(ciclo), JSON.stringify(merged));
    } else {
      setDatos(prev => upsert(prev, normalizarEvaluaciones(newData, ciclo)));
    }
  };

  const handleDataDelete = (id: string) => {
    setDatos(prev => prev.filter(item => item.id !== id));
  };

  const handleDataDeleteAll = () => {
    if (confirm('¿Está seguro de eliminar TODOS los datos de este ciclo? Esta acción no se puede deshacer.')) {
      setDatos([]);
      localStorage.removeItem(LS_KEY(cicloActual));
      if (isSupabaseConfigured() && currentUser) {
        saveEvaluacionData(cicloActual, []).catch(console.error);
      }
    }
  };

  const handleGraficoReady = useCallback((element: HTMLElement, index: number) => {
    setGraficosElements(prev => {
      if (prev[index] === element) return prev;
      const nuevos = [...prev];
      nuevos[index] = element;
      return nuevos;
    });
  }, []);

  // ── Gestión CRUD de ciclos ───────────────────────────────────────────────
  const handleDeleteCicloCache = (ciclo: string) => {
    localStorage.removeItem(LS_KEY(ciclo));
    if (ciclo === cicloActual) setDatos([]);
  };

  const handleDeleteCicloDb = async (ciclo: string) => {
    if (!isSupabaseConfigured() || !currentUser) return;
    await Promise.all([
      deleteEvaluacionData(ciclo),
      deleteMatriculados(ciclo),
    ]);
    const ciclos = await getCiclosDisponibles();
    setCiclosDisponibles(ciclos);
    if (ciclo === cicloActual) {
      setDatos([]);
      setMatriculados([]);
    }
  };

  const handleRefreshCiclos = async () => {
    if (!isSupabaseConfigured() || !currentUser) return;
    const ciclos = await getCiclosDisponibles();
    setCiclosDisponibles(ciclos);
  };

  const handleLogout = async () => {
    await signOut();
    setCurrentUser(null);
    setCiclosDisponibles([]);
    setDatos([]);
  };

  // onAuthStateChange maneja la carga de datos; aquí solo cerramos el modal
  const handleAuthSuccess = () => {
    setShowAuthModal(false);
  };

  const handlePublicar = async () => {
    if (!currentUser) return;
    const ok = await publishReport(cicloActual, datos, matriculados);
    setPublishMsg(ok ? `✓ Ciclo ${cicloActual} publicado` : '✗ Error al publicar');
    setTimeout(() => setPublishMsg(''), 4000);
    if (ok) {
      const ciclos = await getPublicCiclos();
      setCiclosPublicos(ciclos);
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-content">
          <div className="app-header-brand">
            <img src="/logo-upt.png" alt="Logo UPT" className="app-header-logo" />
            <div>
              <h1>Tu Opinión Cuenta</h1>
              <p>Sistema de Evaluación de la Calidad Educativa</p>
            </div>
          </div>
          {!currentUser && !isSupabaseConfigured() && (
            <div className="supabase-warning">
              ⚠️ Configura Supabase para guardar datos en la nube
            </div>
          )}
        </div>
      </header>

      <Navigation
        vistaActual={vistaActual}
        onCambiarVista={setVistaActual}
        currentUser={currentUser}
        onLogin={() => setShowAuthModal(true)}
        onLogout={handleLogout}
        cicloActual={cicloActual}
        ciclosDisponibles={ciclosDisponibles}
        ciclosPublicos={ciclosPublicos}
        onCicloChange={handleCicloChange}
        onPublicar={handlePublicar}
        publishMsg={publishMsg}
      />

      <main className="app-main">
        <div className="container">
          {loadingData ? (
            <div className="loading-container">
              <div className="spinner" />
              <p>Cargando datos del ciclo {cicloActual}...</p>
            </div>
          ) : vistaActual === 'datos' && currentUser ? (
            <DataEntryView
              datos={datos}
              graficosElements={graficosElements}
              currentUser={currentUser}
              onDataAdd={handleDataAdd}
              onDataImport={handleDataImport}
              onDataDelete={handleDataDelete}
              onDataDeleteAll={handleDataDeleteAll}
              cicloActual={cicloActual}
              ciclosDisponibles={ciclosDisponibles}
              onGraficoReady={handleGraficoReady}
              matriculados={matriculados}
              onMatriculadosChange={setMatriculados}
              onCicloChange={handleCicloChange}
              onDeleteCicloCache={handleDeleteCicloCache}
              onDeleteCicloDb={handleDeleteCicloDb}
              onRefreshCiclos={handleRefreshCiclos}
            />
          ) : vistaActual === 'informe' && currentUser ? (
            <InformeFinalView datos={datos} matriculados={matriculados} cicloActual={cicloActual} />
          ) : vistaActual === 'recomendaciones' && currentUser ? (
            <RecomendacionesIAView datos={datos} matriculados={matriculados} cicloActual={cicloActual} />
          ) : (
            <ReportsView
              datos={datos}
              cicloActual={cicloActual}
              onGraficoReady={handleGraficoReady}
              esPublico={!currentUser}
              matriculados={matriculados}
            />
          )}
        </div>
      </main>

      <footer className="app-footer">
        <p>
          &copy; 2026 Sistema de Evaluación Académica - Tu Opinión Cuenta
          {currentUser && (
            <span className="footer-ciclo"> · Ciclo {cicloActual}</span>
          )} - By Cesar Chavez.
        </p>
      </footer>

      {showAuthModal && (
        <AuthModal
          onClose={() => { setShowAuthModal(false); setAuthInitialMode('login'); }}
          onSuccess={handleAuthSuccess}
          initialMode={authInitialMode}
        />
      )}
    </div>
  );
}

export default App;
