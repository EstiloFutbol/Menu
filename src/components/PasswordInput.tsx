import { Eye, EyeOff } from 'lucide-react'
import { type InputHTMLAttributes, useState } from 'react'

// Campo de contraseña con un botón (ojo) para ver lo escrito y comprobar que está bien.
export function PasswordInput({ className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false)
  // El margen de arriba va en el contenedor, para que el ojo quede centrado en el campo.
  const classes = className.split(/\s+/).filter(Boolean)
  const margin = classes.filter((name) => /^mt-/.test(name)).join(' ')
  const field = classes.filter((name) => !/^mt-/.test(name)).join(' ')
  return <div className={`relative ${margin}`}>
    <input {...props} type={visible ? 'text' : 'password'} className={`${field} pr-11`} />
    <button
      type="button"
      onClick={() => setVisible((current) => !current)}
      aria-label={visible ? 'Ocultar la contraseña' : 'Ver la contraseña'}
      aria-pressed={visible}
      title={visible ? 'Ocultar' : 'Ver'}
      className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-2xl text-neutral-400 hover:text-neutral-700"
    >
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  </div>
}
