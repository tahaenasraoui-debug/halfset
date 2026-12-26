package app.halfset.textreader

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TextReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TextReader")

    AsyncFunction("read") { uri: String, _: List<String>, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      val image = try {
        InputImage.fromFilePath(context, Uri.parse(uri))
      } catch (e: Exception) {
        recognizer.close()
        promise.reject(CodedException("ERR_IMAGE", "The picture could not be opened", e))
        return@AsyncFunction
      }
      recognizer.process(image)
        .addOnSuccessListener { found ->
          promise.resolve(found.textBlocks.flatMap { it.lines }.mapNotNull { line ->
            val b = line.boundingBox ?: return@mapNotNull null
            mapOf("text" to line.text, "x" to b.left, "y" to b.top, "w" to b.width(), "h" to b.height())
          })
        }
        .addOnFailureListener { promise.reject(CodedException("ERR_READ", "The picture could not be read", it)) }
        .addOnCompleteListener { recognizer.close() }
    }
  }
}
