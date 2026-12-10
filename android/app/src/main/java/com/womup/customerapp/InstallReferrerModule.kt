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
    try {
      val client = InstallReferrerClient.newBuilder(reactApplicationContext).build()
      client.startConnection(object : InstallReferrerStateListener {
        override fun onInstallReferrerSetupFinished(responseCode: Int) {
          try {
            if (responseCode == InstallReferrerClient.InstallReferrerResponse.OK) {
              val referrerUrl = client.installReferrer?.installReferrer
              promise.resolve(referrerUrl)
            } else {
              promise.resolve(null)
            }
          } catch (e: Exception) {
            promise.resolve(null)
          } finally {
            try {
              client.endConnection()
            } catch (_: Exception) {}
          }
        }

        override fun onInstallReferrerServiceDisconnected() {
          // No-op; promise already settled or will be ignored
        }
      })
    } catch (e: Exception) {
      promise.resolve(null)
    }
  }
}
