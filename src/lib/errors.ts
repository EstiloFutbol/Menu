// Convierte errores de Supabase/Postgres en mensajes para el usuario, sin mostrar
// detalles internos (nombres de tablas, restricciones o SQL).

type ErrorOverrides = {
  // Mensaje cuando el registro está en uso en otra tabla (clave foránea).
  inUse?: string
  // Mensaje cuando ya existe un registro igual (restricción única).
  duplicate?: string
}

// Mensajes que lanzan nuestras funciones SQL, traducidos.
const knownMessages: Record<string, string> = {
  'New password should be different from the old password.': 'La contraseña nueva debe ser distinta de la actual.',
  'Auth session missing!': 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  'Authentication required': 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  'Ingredient not found': 'No se ha encontrado el producto.',
  'Ingredient does not belong to current user': 'No se ha encontrado el producto.',
  'Invalid product': 'Alguno de los productos ya no existe.',
  'Invalid recipe': 'Alguna de las recetas ya no existe.',
  'Nothing to add': 'No hay nada que añadir.',
  'Planned recipe not found': 'Esa receta ya no está en el menú.',
  'Planned product not found': 'Ese producto ya no está en el menú.',
  'This planned recipe has already been completed': 'Esta planificación ya estaba completada. No se ha descontado nada de nuevo.',
  'This planned product has already been completed': 'Este producto ya estaba completado. No se ha descontado nada de nuevo.',
  'Purchase not found': 'No se ha encontrado el ticket.',
  'Purchase item not found': 'No se ha encontrado la línea del ticket.',
  'Store name is required': 'Indica la tienda.',
  'Invalid total amount': 'El total del ticket no es válido.',
  'Product names are required': 'Todas las líneas necesitan un producto.',
  'Product price cannot be negative': 'El precio no puede ser negativo.',
  'Product quantity must be greater than zero': 'La cantidad debe ser mayor que cero.',
  'Quantity must be greater than zero': 'La cantidad debe ser mayor que cero.',
  'Servings must be greater than zero': 'Las raciones deben ser mayores que cero.',
  'Ingredient quantity cannot be negative': 'La cantidad no puede ser negativa.',
  'Recipe not found': 'No se ha encontrado la receta.',
  'Recipe name is required': 'La receta necesita un nombre.',
  'Este producto ya tiene uso en recetas, menú, compras o consumos. No se puede eliminar sin perder histórico.': 'Este producto se ha usado en recetas, menú, compras o consumos, así que no se puede borrar sin perder el histórico. Puedes fusionarlo con otro producto.',
  'Cannot merge a product with itself': 'Elige un producto distinto para fusionar.',
  'Merge conflict in menu': 'Los dos productos están en la misma comida del menú con unidades que no se pueden sumar. Quita uno de esa comida y vuelve a intentarlo.',
  'Consumption not found': 'Ese consumo ya no existe. Recarga la página.',
  'Invite limit reached': 'Ya tienes 5 invitaciones sin usar. Anula alguna o espera a que caduquen.',
  'Invite not found': 'No se ha encontrado esa invitación o ya se ha usado.',
  // Altas de cuenta: Supabase devuelve este texto cuando la base de datos rechaza el alta (código no válido).
  'Database error saving new user': 'El código de invitación no es válido, ha caducado o ya se usó.',
  'Signups not allowed for this instance': 'Ahora mismo no se pueden crear cuentas nuevas.',
  'User already registered': 'Ya existe una cuenta con ese correo. Entra con tu contraseña.',
  'Invalid invite kind': 'Ese tipo de invitación no existe.',
  'Only the household owner can invite': 'Solo el responsable del hogar puede invitar a otras personas a él.',
  'Invalid invite code': 'El código no es válido, ha caducado o ya se usó. Pide una invitación nueva.',
  'Already a member': 'Ya estás en ese hogar. Puedes cambiar a él en «Tus hogares».',
  'Not a member of this household': 'Ya no estás en ese hogar.',
  'Cannot leave the personal household': 'Tu hogar personal no se puede dejar: siempre es tuyo.',
  'Only the household owner can remove members': 'Solo el responsable del hogar puede quitar a alguien.',
  'Use leave_household to leave': 'Para irte del hogar usa «Salir del hogar».',
  'Only the household owner can rename it': 'Solo el responsable puede cambiar el nombre del hogar.',
  'Invalid household name': 'El nombre del hogar debe tener entre 1 y 80 caracteres.',
  'Choose a different week': 'Elige una semana distinta.',
  'Slot has consumption': 'No puedes convertir en “Comida fuera” una comida que ya tiene algo consumido.',
  'Too many feedback messages': 'Hoy ya has enviado muchos comentarios. Mañana podrás enviar más.',
}

function errorParts(cause: unknown): { message: string; code: string | null } {
  if (cause && typeof cause === 'object') {
    const value = cause as { message?: unknown; code?: unknown }
    return { message: typeof value.message === 'string' ? value.message : '', code: typeof value.code === 'string' ? value.code : null }
  }
  return { message: typeof cause === 'string' ? cause : '', code: null }
}

export function friendlyError(cause: unknown, fallback: string, overrides: ErrorOverrides = {}): string {
  const { message, code } = errorParts(cause)
  if (!message && !code) return fallback

  if (knownMessages[message]) return knownMessages[message]
  const pantryConflict = message.match(/^Merge conflict in pantry: ([\d.]+) (\S+) and ([\d.]+) (\S+)/)
  if (pantryConflict) return `En la despensa tienes uno en ${pantryConflict[2]} y el otro en ${pantryConflict[4]}, y no se pueden sumar. Ajusta uno de los dos en Despensa y vuelve a intentarlo.`
  if (message.startsWith('Incompatible pantry unit')) return 'La unidad no es compatible con la que tienes en despensa.'
  if (code === '23503') return overrides.inUse ?? 'No se puede completar porque está en uso en otra parte de la app.'
  if (code === '23505') return overrides.duplicate ?? 'Ya existe un elemento igual.'
  if (code === '42501' || /row-level security/i.test(message)) return 'No tienes permiso para hacer esto.'
  if (/failed to fetch|networkerror|load failed/i.test(message)) return 'No hay conexión. Comprueba tu red e inténtalo de nuevo.'

  // Errores de Postgres no previstos (tienen código SQLSTATE o hablan de restricciones): mensaje genérico.
  if (code || /constraint|violates|relation|column|syntax/i.test(message)) return fallback

  // El resto son mensajes propios, ya pensados para el usuario (por ejemplo los de validación).
  return message
}
