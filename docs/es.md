# Lynk & Co

Lynk & Co 01 para Gladys Assistant: batería, carga, puertas, cierre, kilometraje y presión de neumáticos de su coche, a través de la nube de Lynk & Co.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Lynk & Co** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca el **correo** y la **contraseña** de su cuenta Lynk & Co. El **intervalo de actualización** (300 s por defecto, mínimo un minuto) fija la frecuencia de lectura del coche. **Probar la conexión** comprueba el inicio de sesión. Gladys guarda la contraseña y solo la envía a la nube de Lynk & Co.

## Uso

Abra la pestaña **Descubrimiento** y añada su vehículo. Expone el nivel de batería y la autonomía eléctrica, el estado de carga y de conexión, el kilometraje, el estado de puertas y ventanas, las cuatro presiones de neumáticos y un interruptor para cerrar o abrir el coche. El servicio funciona solo a través de la nube: el coche se lee mediante los servidores de Lynk & Co, por lo que los valores pueden llegar con unos minutos de retraso.

## Escenas y paneles

**Disparadores**: _Carga modificada_ (iniciada o detenida, con el nivel de batería), _Cierre modificado_ (cerrado o abierto), _Puerta o ventana modificada_ (abierta o cerrada). Se disparan cuando una lectura detecta un cambio.

**Acciones**: _Actualizar el vehículo_ (salidas: nivel de batería, cerrado) y _Cerrar o abrir el vehículo_ (salida: cerrado).

**Widget**: _Estado del vehículo_ muestra en directo batería y autonomía, cierre, carga y aberturas, con los botones Actualizar y Cerrar/Abrir. Elija el vehículo en los ajustes del widget, o déjelo vacío para el primero.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-lynk-co/issues).
