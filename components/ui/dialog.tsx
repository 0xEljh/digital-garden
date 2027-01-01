import { Dialog as ChakraDialog, Portal } from "@chakra-ui/react"

interface DialogContentProps extends ChakraDialog.ContentProps {
  backdropProps?: ChakraDialog.BackdropProps
}

export const DialogContent = ({ backdropProps, ...rest }: DialogContentProps) => (
  <Portal>
    <ChakraDialog.Backdrop {...backdropProps} />
    <ChakraDialog.Positioner>
      <ChakraDialog.Content {...rest} />
    </ChakraDialog.Positioner>
  </Portal>
)

export const DialogRoot = ChakraDialog.Root
export const DialogTitle = ChakraDialog.Title
