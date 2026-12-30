---
description: Datos de ejemplo, privacidad y render seguro en la versión web
---

# Datos y seguridad

- Ejemplos, fixtures y tests: nombres, clubes y ejércitos **inventados**. No copiar datos del `.ods` ni de exportaciones reales.
- La vista pública no tiene login: todo lo que se renderice allí es visible a cualquiera con la URL. Cualquier dato nuevo en esa vista requiere confirmación.
- No insertar datos de usuario con `innerHTML` sin escapar (hallazgo H2 del análisis); las importaciones (CSV/JSON) se validan con esquema.
- La zona de organizador (incluido el histórico) exige sesión; el método de autenticación está por decidir.
