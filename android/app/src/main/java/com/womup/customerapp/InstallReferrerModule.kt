package com.womup.customerapp

import com.android.installreferrer.api.InstallReferrerClient
import com.android.installreferrer.api.InstallReferrerStateListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class InstallReferrerModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "InstallReferrerModule"

  @ReactMethod
  fun getInstallReferrer(promise: Promise) {
    var settled = false
    try {
      val client = InstallReferrerClient.newBuilder(reactApplicationContext).build()
      client.startConnection(object : InstallReferrerStateListener {
        override fun onInstallReferrerSetupFinished(responseCode: Int) {
          if (settled) return
          settled = true
          try {
            android.util.Log.d("WomupReferrer", "Response code: $responseCode")
            if (responseCode == InstallReferrerClient.InstallReferrerResponse.OK) {
              val referrerUrl = client.installReferrer?.installReferrer
              android.util.Log.d("WomupReferrer", "Raw referrer: $referrerUrl")
              promise.resolve(referrerUrl)
            } else {
              promise.resolve(null)
            }
          } catch (e: Exception) {
            android.util.Log.w("WomupReferrer", "Read error: ${e.message}")
            promise.resolve(null)
          } finally {
            try {
              client.endConnection()
            } catch (_: Exception) {}
          }
        }

        override fun onInstallReferrerServiceDisconnected() {
          if (!settled) {
            settled = true
            android.util.Log.w("WomupReferrer", "Service disconnected before response")
            promise.resolve(null)
          }
        }
      })
    } catch (e: Exception) {
      if (!settled) {
        settled = true
        android.util.Log.w("WomupReferrer", "Setup error: ${e.message}")
        promise.resolve(null)
      }
    }
  }
}
