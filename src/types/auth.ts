export type User = {
  id: string
  email: string
  first_name: string
  last_name: string
  role: string
  custom_roles: string[]
  permissions: string[]
  created_at: string
}

export type RegisterInput = {
  email: string
  password: string
  first_name: string
  last_name: string
}

export type LoginInput = {
  email: string
  password: string
}
