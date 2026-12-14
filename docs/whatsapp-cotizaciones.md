# WhatsApp al guardar una cotización

La opción aparece en **Nueva cotización** para la empresa configurada. El asesor verifica el celular y marca la autorización del cliente. Al guardar, la API registra la cotización y, si corresponde, deja un mensaje pendiente. Un proceso del backend envía el resumen en segundo plano: productos, modalidad, valores y cuotas estimadas, si aplican. El mensaje no incluye cédula, documentos adjuntos ni notas internas. La cotización no se vuelve a guardar si falla WhatsApp.

El visor de la cotización muestra el estado. **Aceptado** significa que Meta devolvió un identificador; no confirma entrega ni lectura. Un resultado **no confirmado** no se reenvía automáticamente para no duplicar un posible envío. El piloto no incluye webhooks de entrega ni PDF por WhatsApp.

## Primera prueba con el número de Meta

1. En [Configuración de la API de WhatsApp de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started), identifica el **Phone Number ID** del número emisor de prueba y una versión de Graph que aparezca en el ejemplo de Meta. Verifica como destinatario tu propio celular de WhatsApp. El emisor de prueba y el destinatario son distintos.
2. Envía el mensaje de prueba `hello_world` desde Meta a tu celular verificado y **responde desde ese celular** al emisor de prueba antes de probar el CRM. El piloto sin plantilla envía texto con los valores reales de la cotización; solo se puede usar dentro de las 24 horas posteriores a un mensaje del destinatario. Fuera de esa ventana, Meta exige una [plantilla aprobada](https://whatsappbusiness.com/policy/). `hello_world` sirve para abrir la conversación de prueba; no incluye los datos de la cotización.
3. En el **backend** (.NET, en IIS si corresponde), configura estas variables en el entorno del servicio, fuera de Git. No pongas el token en el frontend, en variables `VITE_*`, en archivos versionados ni en el chat. Usa los valores que muestra tu aplicación de Meta, no estos marcadores.

   | Variable del backend | Qué poner |
   | --- | --- |
   | `WhatsAppQuotes__CompanyId` | GUID de la empresa CRM de prueba, **no** el identificador de Meta ni el NIT. Se puede ver en la respuesta de empresas del CRM o pedir al administrador. |
   | `WhatsAppQuotes__PhoneNumberId` | **Phone Number ID** del emisor de prueba de Meta, no su número visible y no el WABA ID. |
   | `WhatsAppQuotes__GraphVersion` | Versión del ejemplo en Meta, con formato `vNN.N`. |
   | `WhatsAppQuotes__AccessToken` | Token vigente con permiso de envío, configurado como secreto del backend. El token temporal debe renovarse si vence. |
   | `WhatsAppQuotes__TestMode` | `true` (valor predeterminado). |
   | `WhatsAppQuotes__TestRecipient` | Tu número verificado con indicativo internacional, únicamente dígitos, sin `+` ni espacios. |
   | `WhatsAppQuotes__Enabled` | `true` al iniciar el piloto, después de completar lo anterior. Si se omite, está apagado. |

4. Publica el backend actualizado y el frontend. El arranque normal de la API aplica la migración EF que agrega la cola de WhatsApp. Conserva los secretos y archivos del servidor. Reinicia el backend tras cambiar las variables. Verifica el estado normal de la API antes de guardar la primera cotización.
5. Selecciona la empresa de prueba en el CRM. Crea una cotización **ficticia**, indica tu celular verificado con su indicativo, marca la autorización y guarda. Verifica el estado en el CRM y el mensaje recibido en el celular. Con otro número el CRM guarda la cotización sin enviar: el modo de prueba **no sustituye** el número de la cotización por el de prueba.

Si no aparece la casilla, revisa la empresa activa y las variables del backend. Si falla el envío, valida token, número autorizado y ventana de conversación; los logs del backend muestran el ID de cotización y el código de Meta, no el teléfono, texto ni token. Pendientes que llevan más de 15 minutos no se envían. Para parar el piloto, desactiva `WhatsAppQuotes__Enabled` y reinicia el servicio.

## Después del piloto

Para avisar automáticamente sin una conversación abierta, usa un número comercial de esa empresa y una plantilla aprobada para el resumen pedido por el cliente. Mantén la autorización del destinatario. No desactives el modo de prueba hasta verificar el número, consentimiento, política de Meta y la plantilla.

La integración espera una plantilla **de texto**, sin cabecera ni parámetros en botones y con cuatro variables **posicionales** en el cuerpo. Ejemplo para someter a aprobación: «Hola, {{1}}. Te enviamos la cotización {{2}} que solicitaste. Resumen: {{3}}. Fecha de validez: {{4}}. Si tienes dudas, responde a este mensaje». Configura el nombre aprobado en `WhatsAppQuotes__TemplateName` y su idioma exacto en `WhatsAppQuotes__TemplateLanguage` (por ejemplo, `es` si ese fue el idioma aprobado). La cotización de ejemplo debe ser ficticia. Con `TestMode=false`, el backend exige plantilla; no usa texto libre. En esta versión se habilita **una empresa** por despliegue.

Referencias: [Primeros pasos con Meta Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started), [plantillas de WhatsApp](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview) y [política de WhatsApp Business](https://whatsappbusiness.com/policy/).
