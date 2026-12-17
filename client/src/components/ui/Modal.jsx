import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
export function Modal({ title, children, close }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          aria-describedby={undefined}
          className="modal"
          onOpenAutoFocus={(event) => {
            const first = event.currentTarget.querySelector('[data-cancel], form input')
            if (first) {
              event.preventDefault()
              first.focus()
            }
          }}
        >
          <div className="between">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
