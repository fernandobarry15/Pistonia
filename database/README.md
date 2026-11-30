# Modelo relacional para implementación definitiva

`schema.sql` deriva las entidades y relaciones de la sección 4.2 del informe. Se validó su ejecución con SQLite. Los importes se guardan en centavos. Incluye restricciones PK/FK, unicidad, cantidades positivas, kilometraje no decreciente, aprobación de mantenimiento y unicidad del historial. La aplicación web estática no usa esta base de datos: su persistencia permanece en el navegador para poder desplegarla en GitHub Pages. Las extensiones de cobros, cuentas de cliente y pedidos requerirán tablas y servicios adicionales al migrar a producción.

Crear una base de prueba con Python 3:

```bash
python -c "import sqlite3,pathlib; c=sqlite3.connect('pistonia.sqlite'); c.executescript(pathlib.Path('database/schema.sql').read_text()); c.close()"
python database/backup.py pistonia.sqlite respaldos
```

Para el respaldo diario real, programar el segundo comando en el servidor (cron o Programador de tareas de Windows) y verificar la restauración en un archivo aparte. La base SQLite de prueba no contiene datos del prototipo. Se requiere una API autenticada, validación del lado del servidor, integración de la UI, transacciones con `BEGIN IMMEDIATE` y un plan de pruebas de concurrencia para completar el despliegue real.
