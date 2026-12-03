import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonBadge, IonButton, IonContent, IonSelect, IonSelectOption, IonSpinner, IonTextarea } from '@ionic/angular';
import { Geolocation } from '@capacitor/geolocation';

import { CursosApiService, type Curso, type Usuario } from '../services/cursos-api.service';

type Section = 'inicio' | 'cursos' | 'usuarios' | 'reportes';
type Report = 'usuarios' | 'cursos' | 'institucion';
type CursoForm = Omit<Curso, 'id'> & { id?: string | null };
type UsuarioForm = Omit<Usuario, 'id'> & { id?: string | null };

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [FormsModule, IonBadge, IonButton, IonContent, IonSelect, IonSelectOption, IonSpinner, IonTextarea],
})
export class HomePage {
  private readonly api = inject(CursosApiService);
  token = '';
  section: Section = 'inicio';
  report: Report = 'usuarios';
  isLogin = true;
  loading = false;
  errorMessage = '';
  successMessage = '';

  loginEmail = '';
  loginPassword = '';

  cursos: Curso[] = [];
  usuarios: Usuario[] = [];
  resultadosCursos: Curso[] = [];
  resultadosUsuarios: Usuario[] = [];

  cursoForm: CursoForm = this.emptyCurso();
  usuarioForm: UsuarioForm = this.emptyUsuario();
  editingCurso = false;
  editingUsuario = false;
  cursoFormOpen = false;
  usuarioFormOpen = false;
  filtroNombre = '';
  filtroEmail = '';
  filtroNivel = 'TODOS';
  filtroModalidad = 'TODOS';
  filtroInstitucion = '';

  constructor() {
    this.token = localStorage.getItem('cursos_app_token') ?? '';
    this.isLogin = !this.token;
    if (this.token) {
      void this.loadDashboard();
    }
  }

  async login(): Promise<void> {
    this.clearMessages();
    if (!this.loginEmail.trim() || !this.loginPassword) {
      this.errorMessage = 'Completa tu correo y contraseña para continuar.';
      return;
    }
    this.loading = true;
    try {
      this.token = await this.api.login(this.loginEmail.trim(), this.loginPassword);
      localStorage.setItem('cursos_app_token', this.token);
      this.isLogin = false;
      this.loginPassword = '';
      this.successMessage = '¡Bienvenido! Sesión iniciada correctamente.';
      try {
        await this.loadDashboard();
      } catch (dashError) {
        console.warn('Advertencia al cargar datos iniciales del panel:', dashError);
      }
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No fue posible iniciar sesión.');
    } finally {
      this.loading = false;
    }
  }

  logout(): void {
    localStorage.removeItem('cursos_app_token');
    this.token = '';
    this.isLogin = true;
    this.section = 'inicio';
    this.cursos = [];
    this.usuarios = [];
    this.clearMessages();
  }

  async navigate(section: Section): Promise<void> {
    this.section = section;
    this.clearMessages();
    if (section === 'cursos') await this.loadCursos();
    if (section === 'usuarios') await this.loadUsuarios();
    if (section === 'reportes') {
      this.resultadosCursos = [];
      this.resultadosUsuarios = [];
    }
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      [this.cursos, this.usuarios] = await Promise.all([this.api.getCursos(), this.api.getUsuarios()]);
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudo cargar el panel.');
      this.cursos = Array.isArray(this.cursos) ? this.cursos : [];
      this.usuarios = Array.isArray(this.usuarios) ? this.usuarios : [];
    } finally {
      this.loading = false;
    }
  }

  async loadCursos(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      this.cursos = await this.api.getCursos();
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudieron cargar los cursos.');
      this.cursos = [];
    } finally {
      this.loading = false;
    }
  }

  async loadUsuarios(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      this.usuarios = await this.api.getUsuarios();
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudieron cargar los usuarios.');
      this.usuarios = [];
    } finally {
      this.loading = false;
    }
  }

  openNewCurso(): void {
    this.cursoForm = this.emptyCurso();
    this.editingCurso = false;
    this.cursoFormOpen = true;
    this.clearMessages();
  }

  openEditCurso(curso: Curso): void {
    this.cursoForm = { ...curso };
    this.editingCurso = true;
    this.cursoFormOpen = true;
    this.clearMessages();
  }

  closeCursoForm(): void {
    this.cursoFormOpen = false;
  }

  async saveCurso(): Promise<void> {
    this.clearMessages();
    if (!this.cursoForm.nombre.trim() || !this.cursoForm.codigo?.trim()) {
      this.errorMessage = 'El nombre y el código del curso son obligatorios.';
      return;
    }
    this.loading = true;
    try {
      const curso = {
        ...this.cursoForm,
        id: this.editingCurso ? this.cursoForm.id : Date.now().toString(),
        nombre: this.cursoForm.nombre.trim(),
        codigo: this.cursoForm.codigo.trim(),
      };
      if (this.editingCurso && curso.id) {
        await this.api.updateCurso(curso.id, curso);
        this.successMessage = 'Curso actualizado correctamente.';
      } else {
        await this.api.createCurso(curso);
        this.successMessage = 'Curso creado correctamente.';
      }
      this.cursoFormOpen = false;
      await this.loadCursos();
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudo guardar el curso.');
    } finally {
      this.loading = false;
    }
  }

  async deleteCurso(curso: Curso): Promise<void> {
    if (!curso.id || !window.confirm(`¿Eliminar el curso "${curso.nombre}"?`)) return;
    this.clearMessages();
    this.loading = true;
    try {
      await this.api.deleteCurso(curso.id);
      this.successMessage = 'Curso eliminado correctamente.';
      await this.loadCursos();
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudo eliminar el curso.');
    } finally {
      this.loading = false;
    }
  }

  async useCurrentLocation(): Promise<void> {
    this.clearMessages();
    this.loading = true;
    try {
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });
      this.cursoForm.ubicacion = `${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`;
      this.successMessage = 'Ubicación GPS obtenida mediante Capacitor Geolocation.';
    } catch (error) {
      console.warn('Capacitor Geolocation error, intentando respaldo web:', error);
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            this.cursoForm.ubicacion = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
            this.successMessage = 'Ubicación GPS agregada al curso.';
            this.loading = false;
          },
          () => {
            this.errorMessage = 'No se pudo obtener la ubicación GPS actual.';
            this.loading = false;
          },
          { enableHighAccuracy: true, timeout: 10000 },
        );
        return;
      }
      this.errorMessage = 'Permite el acceso a la ubicación en el dispositivo para usar el GPS.';
    } finally {
      this.loading = false;
    }
  }

  openNewUsuario(): void {
    this.usuarioForm = this.emptyUsuario();
    this.editingUsuario = false;
    this.usuarioFormOpen = true;
    this.clearMessages();
  }

  openEditUsuario(usuario: Usuario): void {
    this.usuarioForm = { ...usuario, password: '' };
    this.editingUsuario = true;
    this.usuarioFormOpen = true;
    this.clearMessages();
  }

  closeUsuarioForm(): void {
    this.usuarioFormOpen = false;
  }

  async saveUsuario(): Promise<void> {
    this.clearMessages();
    if (!this.usuarioForm.name.trim() || !this.usuarioForm.email.trim()) {
      this.errorMessage = 'El nombre y el correo son obligatorios.';
      return;
    }
    if (!this.editingUsuario && !this.usuarioForm.password?.trim()) {
      this.errorMessage = 'La contraseña es obligatoria para nuevos usuarios.';
      return;
    }
    this.loading = true;
    try {
      const usuario = {
        ...this.usuarioForm,
        name: this.usuarioForm.name.trim(),
        email: this.usuarioForm.email.trim(),
        password: this.usuarioForm.password?.trim() || null,
      };
      if (this.editingUsuario && usuario.id) {
        await this.api.updateUsuario(usuario.id, usuario);
        this.successMessage = 'Usuario actualizado correctamente.';
      } else {
        await this.api.createUsuario(usuario);
        this.successMessage = 'Usuario creado correctamente.';
      }
      this.usuarioFormOpen = false;
      await this.loadUsuarios();
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudo guardar el usuario.');
    } finally {
      this.loading = false;
    }
  }

  async deleteUsuario(usuario: Usuario): Promise<void> {
    if (!usuario.id || !window.confirm(`¿Eliminar al usuario "${usuario.name}"?`)) return;
    this.clearMessages();
    this.loading = true;
    try {
      await this.api.deleteUsuario(usuario.id);
      this.successMessage = 'Usuario eliminado correctamente.';
      await this.loadUsuarios();
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudo eliminar el usuario.');
    } finally {
      this.loading = false;
    }
  }

  async selectReport(report: Report): Promise<void> {
    this.report = report;
    await this.runReport();
  }

  async runReport(): Promise<void> {
    this.clearMessages();
    this.loading = true;
    try {
      if (this.report === 'usuarios') {
        this.resultadosUsuarios = await this.api.searchUsuarios(this.filtroNombre.trim(), this.filtroEmail.trim());
      } else if (this.report === 'cursos') {
        this.resultadosCursos = await this.api.searchCursos(
          this.filtroNivel === 'TODOS' ? '' : this.filtroNivel,
          this.filtroModalidad === 'TODOS' ? '' : this.filtroModalidad,
        );
      } else if (this.filtroInstitucion.trim()) {
        this.resultadosCursos = await this.api.getCursosByInstitucion(this.filtroInstitucion.trim());
      } else {
        this.resultadosCursos = [];
        this.errorMessage = 'Escribe el nombre de una institución para buscar.';
      }
    } catch (error) {
      this.errorMessage = this.messageFor(error, 'No se pudo ejecutar el reporte.');
      this.resultadosUsuarios = [];
      this.resultadosCursos = [];
    } finally {
      this.loading = false;
    }
  }

  getInitial(text?: string | null): string {
    if (!text || typeof text !== 'string' || !text.trim()) return 'C';
    return text.trim().charAt(0).toUpperCase();
  }

  private emptyCurso(): CursoForm {
    return {
      nombre: '',
      codigo: '',
      descripcion: '',
      institucion: '',
      ubicacion: '',
      modalidad: 'VIRTUAL',
      nivel: 'BASICO',
    };
  }

  private emptyUsuario(): UsuarioForm {
    return {
      name: '',
      email: '',
      password: '',
      role: 'USER',
      status: 'ACTIVE',
    };
  }

  private messageFor(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }
}
