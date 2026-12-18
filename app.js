
/* =====================================
   RUTA 360 - SISTEMA PRINCIPAL
   EN RUTA
===================================== */

document.addEventListener("DOMContentLoaded", () => {

  console.log("RUTA 360 iniciado correctamente");

  // ELEMENTOS PRINCIPALES
  const startButton = document.getElementById("startButton");
  const sosButton = document.getElementById("sosButton");
  const emergencyButton = document.getElementById("emergencyButton");

  // INICIAR VIAJE
  if (startButton) {
    startButton.addEventListener("click", () => {
      alert("RUTA 360: Preparando tu viaje.");
    });
  }

  // BOTONES SOS
  function activateSOS() {
    const confirmSOS = confirm(
      "¿Necesitas activar una emergencia?\n\nEsta función todavía está en desarrollo."
    );

    if (confirmSOS) {
      alert(
        "El módulo SOS está en preparación. Si estás en peligro, contacta directamente a los servicios de emergencia."
      );
    }
  }

  if (sosButton) {
    sosButton.addEventListener("click", activateSOS);
  }

  if (emergencyButton) {
    emergencyButton.addEventListener("click", activateSOS);
  }

  // NAVEGACIÓN DE MÓDULOS
  const menuCards = document.querySelectorAll(".menu-card");

  menuCards.forEach(card => {
    card.addEventListener("click", () => {
      const section = card.dataset.section;

      console.log("Módulo seleccionado:", section);

      const moduleNames = {
        viajes: "Rutas y viajes",
        vehiculo: "Mi vehículo",
        comunidad: "Comunidad",
        radio: "Radio de ruta",
        emergencia: "Mi perfil SOS",
        asistencia: "Asistencia",
        lugares: "Lugares seguros",
        reportes: "Reportes"
      };

      alert(
        moduleNames[section] +
        "\n\nEste módulo será desarrollado próximamente."
      );
    });
  });

  // COMPROBAR CONEXIÓN
  window.addEventListener("online", () => {
    console.log("Conexión a internet recuperada");
  });

  window.addEventListener("offline", () => {
    console.log("Sin conexión a internet");
  });

});
