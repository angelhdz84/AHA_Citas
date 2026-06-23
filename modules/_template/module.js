window.mod_template = {
  async render() {
    return `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h1 class="text-2xl font-bold"><i class="bi bi-grid text-primary"></i> Nombre Módulo</h1>
          <button class="btn btn-primary btn-sm" onclick="mod_template.accion()">
            <i class="bi bi-plus-lg"></i> Nuevo
          </button>
        </div>
        <div class="bg-white rounded-2xl shadow-lg p-6">
          <p class="text-gray-500">Contenido del módulo aquí.</p>
        </div>
      </div>`;
  },

  accion() {
    mostrarToast('bi-info-circle', 'Acción', 'Template module', 'alert-info');
  }
};
