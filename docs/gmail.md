# Eventos de Gmail en la web

En un proyecto de Google Cloud separado de Drive, habilita Gmail API, configura el consentimiento con gmail.readonly y crea un cliente OAuth web con retorno https://studenthub-design.vercel.app/api/gmail. Añade GMAIL_CLIENT_ID y GMAIL_CLIENT_SECRET en Vercel y vuelve a desplegar. En pruebas, añade las cuentas de prueba. Antes de abrirlo al público, revisa los requisitos de verificación para permisos restringidos y la política de privacidad de la aplicación.

Entra con cuenta en la web de producción y abre Ajustes → Gmail. Autoriza una cuenta por navegador. El permiso de lectura abarca todo el buzón. La aplicación consulta hasta 20 coincidencias recientes de la bandeja de entrada en los últimos siete días al abrir y aproximadamente cada 15 minutos mientras esté visible. Google devuelve cabeceras y fragmentos al servidor. No se envían a una IA. El servidor devuelve una categoría, fecha, hora y un identificador derivado del mensaje. Se sincronizan como eventos de una hora en Gmail. Si compartes el calendario se compartirán los eventos existentes y se pausará la importación.

Ejemplo de prueba desde otra cuenta: asunto «Tutoría», texto «El 03/02/2030 a las 10:30». Usa una fecha futura. Comprueba que aparece una vez, que «Tutoría cancelada» se ignora y que tras desconectar no entran nuevos eventos. Se interpreta día/mes/año u orden ISO y hora local de 24 horas. No se procesan adjuntos, cambios ni cancelaciones. Las eliminaciones se recuerdan en este navegador para los últimos 500 identificadores.

Ajustes → Gmail permite quitar la conexión local. El permiso cifrado en cookie HttpOnly caduca a los 30 días. Para revocar el permiso en Google usa https://myaccount.google.com/connections. Desconectar conserva los eventos importados.
