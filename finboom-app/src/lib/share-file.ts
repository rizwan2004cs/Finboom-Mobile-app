// Hands a file to the phone's share sheet, so it can be saved, mailed or opened in another app. Files are
// written to the app's private cache and removed the next time one is shared.

import { Directory, File, Paths } from "expo-file-system"
import * as Print from "expo-print"
import * as Sharing from "expo-sharing"

function target(name: string): File {
  const dir = new Directory(Paths.cache, "shared")
  if (dir.exists) dir.delete()
  dir.create()
  return new File(dir, name.replace(/[^\w.-]+/g, "-"))
}

export async function shareText(name: string, content: string, mimeType: string) {
  const file = target(name)
  file.create()
  file.write(content)
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name })
}

export async function sharePdf(name: string, html: string) {
  const { uri } = await Print.printToFileAsync({ html })
  const file = target(name)
  new File(uri).move(file)
  await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", dialogTitle: name })
}
