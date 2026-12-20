export async function copyTextToClipboard(contents) {
  const textArea = document.createElement('textarea')
  textArea.value = contents
  textArea.setAttribute('readonly', '')
  textArea.style.position = 'fixed'
  textArea.style.top = '0'
  textArea.style.left = '0'
  textArea.style.width = '1px'
  textArea.style.height = '1px'
  textArea.style.opacity = '0'
  document.body.appendChild(textArea)
  textArea.focus()
  textArea.select()
  textArea.setSelectionRange(0, contents.length)

  let fallbackError
  try {
    if (!document.execCommand('copy')) {
      fallbackError = new Error('The browser did not allow selection-based copying.')
    } else {
      return
    }
  } catch (error) {
    fallbackError = error
  } finally {
    textArea.remove()
  }

  if (!navigator.clipboard?.writeText) {
    throw fallbackError || new Error('Clipboard access is unavailable in this browser.')
  }

  let timeout
  try {
    await Promise.race([
      navigator.clipboard.writeText(contents),
      new Promise((resolve, reject) => {
        timeout = window.setTimeout(
          () => reject(new Error('Clipboard access timed out.')),
          1000,
        )
      }),
    ])
  } finally {
    window.clearTimeout(timeout)
  }
}
