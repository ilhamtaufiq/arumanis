import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { getGoogleAuthUrl, getGoogleNativeClientId, loginGoogleNativeToken, syncAuthToken } from '@/features/auth/api'
import { loginGoogleNative, loginGoogleNativeTersedia } from '@/features/mobile/lib/native-shell'
import { storePostLoginRedirect } from '@/lib/post-login-redirect'

interface GoogleLoginButtonProps {
    className?: string
    redirectTo?: string
}

export function GoogleLoginButton({ className, redirectTo }: GoogleLoginButtonProps) {
    const [isLoading, setIsLoading] = useState(false)

    async function handleGoogleLogin() {
        setIsLoading(true)

        try {
            // Di shell Android, login Google native lewat Credential
            // Manager: pemilih akun di dalam aplikasi, tanpa browser.
            // APK lama tanpa plugin jatuh ke jalur redirect web.
            if (loginGoogleNativeTersedia()) {
                const webClientId = await getGoogleNativeClientId()
                const idToken = await loginGoogleNative(webClientId)
                if (!idToken) {
                    setIsLoading(false)
                    return
                }
                const token = await loginGoogleNativeToken(idToken)
                await syncAuthToken(token)
                window.location.replace(redirectTo || '/m')
                return
            }
            storePostLoginRedirect(redirectTo)
            const response = await getGoogleAuthUrl()
            window.location.href = response.url
        } catch (error: any) {
            const errorMessage =
                error.response?.data?.message || error.message || 'Failed to connect to Google'
            toast.error(errorMessage)
            setIsLoading(false)
        }
    }

    return (
        <button
            type="button"
            className={`${className} inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50`}
            disabled={isLoading}
            onClick={handleGoogleLogin}
        >
            {isLoading ? (
                <Loader2 className="mr-1 size-4 animate-spin" />
            ) : (
                <svg className="mr-1 size-4" viewBox="0 0 24 24">
                    <path
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        fill="#4285F4"
                    />
                    <path
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        fill="#34A853"
                    />
                    <path
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        fill="#FBBC05"
                    />
                    <path
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        fill="#EA4335"
                    />
                </svg>
            )}
            Google
        </button>
    )
}
