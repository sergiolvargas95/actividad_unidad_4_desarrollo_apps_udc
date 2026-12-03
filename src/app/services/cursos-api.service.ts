import { Injectable } from '@angular/core';

export interface Curso {
  id?: string | null;
  nombre: string;
  codigo?: string | null;
  descripcion?: string | null;
  institucion?: string | null;
  ubicacion?: string | null;
  modalidad?: string | null;
  nivel?: string | null;
}

export interface Usuario {
  id?: string | null;
  name: string;
  email: string;
  password?: string | null;
  role?: string | null;
  status?: string | null;
}

interface LoginResponse {
  token?: string | null;
  accessToken?: string | null;
  jwt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class CursosApiService {
  private readonly baseUrl = 'http://localhost:8080/';

  async login(email: string, password: string): Promise<string> {
    const response = await this.request<any>(
      'api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      false,
    );

    if (typeof response === 'string' && response.trim()) {
      return response.trim();
    }

    const token =
      response?.accessToken ||
      response?.access_token ||
      response?.token ||
      response?.jwt ||
      response?.id_token ||
      response?.bearerToken ||
      response?.data?.token ||
      response?.data?.accessToken ||
      response?.data?.access_token;

    if (!token || typeof token !== 'string') {
      console.error('Respuesta recibida en login:', response);
      throw new Error(
        'El servidor respondió 200 OK pero no devolvió una propiedad de token reconocida (accessToken, access_token, token, jwt).',
      );
    }
    return token;
  }

  async getCursos(): Promise<Curso[]> {
    const res = await this.request<any>('api/cursos');
    return this.ensureArray<Curso>(res);
  }

  createCurso(curso: Curso): Promise<Curso> {
    return this.request('api/cursos', {
      method: 'POST',
      body: JSON.stringify(curso),
    });
  }

  updateCurso(id: string, curso: Curso): Promise<Curso> {
    return this.request(`api/cursos/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(curso),
    });
  }

  deleteCurso(id: string): Promise<void> {
    return this.request(`api/cursos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async searchCursos(nivel: string, modalidad: string): Promise<Curso[]> {
    const query = new URLSearchParams();
    if (nivel) query.set('nivel', nivel);
    if (modalidad) query.set('modalidad', modalidad);
    const res = await this.request<any>(`api/cursos/search?${query.toString()}`);
    return this.ensureArray<Curso>(res);
  }

  async getCursosByInstitucion(institucion: string): Promise<Curso[]> {
    const res = await this.request<any>(`api/cursos/institucion/${encodeURIComponent(institucion)}`);
    return this.ensureArray<Curso>(res);
  }

  async getUsuarios(): Promise<Usuario[]> {
    const res = await this.request<any>('api/users');
    return this.ensureArray<Usuario>(res);
  }

  createUsuario(usuario: Usuario): Promise<Usuario> {
    return this.request('api/users', {
      method: 'POST',
      body: JSON.stringify(usuario),
    });
  }

  updateUsuario(id: string, usuario: Usuario): Promise<Usuario> {
    return this.request(`api/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(usuario),
    });
  }

  deleteUsuario(id: string): Promise<void> {
    return this.request(`api/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async searchUsuarios(nombre: string, email: string): Promise<Usuario[]> {
    const query = new URLSearchParams();
    if (nombre) query.set('nombre', nombre);
    if (email) query.set('email', email);
    const res = await this.request<any>(`api/users/search?${query.toString()}`);
    return this.ensureArray<Usuario>(res);
  }

  private ensureArray<T>(data: any): T[] {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.content)) return data.content;
    if (data && Array.isArray(data.data)) return data.data;
    if (data && Array.isArray(data.items)) return data.items;
    if (data && Array.isArray(data.cursos)) return data.cursos;
    if (data && Array.isArray(data.usuarios)) return data.usuarios;
    return [];
  }

  private async request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');
    if (options.body) headers.set('Content-Type', 'application/json');
    const token = localStorage.getItem('cursos_app_token');
    if (authenticated && token) headers.set('Authorization', `Bearer ${token}`);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    let response: Response;
    try {
      response = await fetch(new URL(path, this.baseUrl), {
        ...options,
        headers,
        signal: controller.signal,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('El servidor no respondió a tiempo (Timeout de 8 segundos).');
      }
      throw new Error('No se pudo conectar con el servidor. Verifica tu conexión.');
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem('cursos_app_token');
      }
      let detail = '';
      try {
        const body: unknown = await response.json();
        if (typeof body === 'object' && body !== null && 'message' in body) {
          const message = body.message;
          if (typeof message === 'string') detail = `: ${message}`;
        }
      } catch {
        // El servidor puede responder con un cuerpo vacío en los errores.
      }
      throw new Error(`Error del servidor (${response.status})${detail}`);
    }

    if (response.status === 204) return undefined as T;
    const rawText = await response.text();
    if (!rawText || !rawText.trim()) return undefined as T;
    try {
      return JSON.parse(rawText) as T;
    } catch {
      return rawText as unknown as T;
    }
  }
}
