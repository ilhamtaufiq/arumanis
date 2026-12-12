import { useMutation, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { createResourceHooks } from '@/lib/create-resource-hooks'
import { createUser, deleteUser, getUser, getUsers, impersonateUser, updateUser, updateUserBidangs } from '../api'
import type { User, UserFormData, UserParams } from '../types'

const resource = createResourceHooks<UserParams, UserFormData, { id: number; data: UserFormData }>({
    key: 'users',
    listFn: getUsers,
    detailFn: getUser,
    createFn: createUser,
    updateFn: updateUser,
    deleteFn: deleteUser,
    messages: {
        deleteSuccess: 'User berhasil dihapus',
        deleteError: 'Gagal menghapus user',
    },
})

export const userKeys = resource.keys
export const useUsersList = resource.useList
export const useUserDetail = (id: number, enabled = true) =>
    resource.useDetail(id, enabled) as UseQueryResult<User>
export const useCreateUser = resource.useCreate!
export const useUpdateUser = resource.useUpdate!
export const useDeleteUser = resource.useDelete!

export function useUpdateUserBidangs() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, bidangIds }: { id: number; bidangIds: number[] }) =>
            updateUserBidangs(id, bidangIds),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: userKeys.all })
        },
    })
}

export function useImpersonateUser() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: number) => impersonateUser(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: userKeys.all })
        },
    })
}