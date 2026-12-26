/**
 * Feature switches. Turning one off hides that part of the apps without
 * removing its code or its data. The apps read these with the signed-in user
 * (`features` in auth/me), so a change here reaches the phone app and the
 * Windows app once the API is deployed. They need no new build.
 */
const features = {
  /**
   * The service sheet on jobs: questions, customer signature, and the hours on
   * site that come from it. While it is off a job can be completed without one.
   * Its routes keep working, because app versions from before this switch
   * still need a signed sheet before they let anyone complete a job.
   */
  serviceSheet: false,
}

export default features
